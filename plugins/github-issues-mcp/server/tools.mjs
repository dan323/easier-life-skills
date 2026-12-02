// Tool definitions and gh argument builders for the github-issues MCP server.
// Every builder returns an argv array for execFile("gh", argv) — no shell, no interpolation.

const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const LABEL_MAX = 100;

function str(args, key, { required = false, max = 65536, allowEmpty = false } = {}) {
  const v = args[key];
  if (allowEmpty && v === '') return '';
  if (v === undefined || v === null || v === '') {
    if (required) throw new Error(`'${key}' is required`);
    return undefined;
  }
  if (typeof v !== 'string') throw new Error(`'${key}' must be a string`);
  if (v.length > max) throw new Error(`'${key}' is too long`);
  return v;
}

function num(args, key) {
  const v = args[key];
  if (!Number.isInteger(v) || v <= 0) throw new Error(`'${key}' must be a positive integer`);
  return String(v);
}

function names(args, key) {
  const v = args[key];
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.some(l => typeof l !== 'string' || !l || l.length > LABEL_MAX || l.includes(','))) {
    throw new Error(`'${key}' must be an array of non-empty names without commas`);
  }
  return v;
}

function repoFlag(args) {
  const repo = str(args, 'repo');
  if (repo === undefined) return [];
  if (!REPO_RE.test(repo)) throw new Error("'repo' must look like owner/name");
  return ['--repo', repo];
}

function limitFlag(args) {
  if (args.limit === undefined) return [];
  if (!Number.isInteger(args.limit) || args.limit < 1 || args.limit > 200) throw new Error("'limit' must be 1-200");
  return ['--limit', String(args.limit)];
}

function oneOf(args, key, allowed) {
  const v = str(args, key);
  if (v !== undefined && !allowed.includes(v)) throw new Error(`'${key}' must be one of: ${allowed.join(', ')}`);
  return v;
}

const REPO_PROP = { type: 'string', description: 'owner/name; defaults to the repo of the current directory' };
const NUM_PROP = { type: 'integer', minimum: 1, description: 'Issue or pull request number' };
const STR_ARRAY = { type: 'array', items: { type: 'string' } };

export const tools = [
  {
    name: 'issue_list',
    description: 'List issues (gh issue list). Returns JSON.',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        state: { type: 'string', enum: ['open', 'closed', 'all'] },
        labels: STR_ARRAY,
        assignee: { type: 'string' },
        search: { type: 'string', description: 'GitHub search query' },
        limit: { type: 'integer', minimum: 1, maximum: 200 },
      },
    },
    build(a) {
      const argv = ['issue', 'list', ...repoFlag(a), '--json', 'number,title,state,labels,assignees,url,updatedAt'];
      const state = oneOf(a, 'state', ['open', 'closed', 'all']);
      if (state) argv.push('--state', state);
      for (const l of names(a, 'labels')) argv.push('--label', l);
      const assignee = str(a, 'assignee', { max: 100 });
      if (assignee) argv.push('--assignee', assignee);
      const search = str(a, 'search', { max: 1000 });
      if (search) argv.push('--search', search);
      return [...argv, ...limitFlag(a)];
    },
  },
  {
    name: 'issue_view',
    description: 'View one issue including body and comments (gh issue view). Returns JSON.',
    inputSchema: { type: 'object', properties: { repo: REPO_PROP, number: NUM_PROP }, required: ['number'] },
    build: a => ['issue', 'view', num(a, 'number'), ...repoFlag(a), '--json', 'number,title,state,body,labels,assignees,author,comments,url'],
  },
  {
    name: 'issue_create',
    description: 'Create an issue (gh issue create). Returns the new issue URL.',
    inputSchema: {
      type: 'object',
      properties: { repo: REPO_PROP, title: { type: 'string' }, body: { type: 'string' }, labels: STR_ARRAY, assignees: STR_ARRAY },
      required: ['title'],
    },
    mutating: true,
    build(a) {
      const argv = ['issue', 'create', ...repoFlag(a), '--title', str(a, 'title', { required: true, max: 256 }), '--body', str(a, 'body') ?? ''];
      for (const l of names(a, 'labels')) argv.push('--label', l);
      for (const u of names(a, 'assignees')) argv.push('--assignee', u);
      return argv;
    },
  },
  {
    name: 'issue_comment',
    description: 'Add a comment to an issue or pull request (gh issue comment).',
    inputSchema: { type: 'object', properties: { repo: REPO_PROP, number: NUM_PROP, body: { type: 'string' } }, required: ['number', 'body'] },
    mutating: true,
    build: a => ['issue', 'comment', num(a, 'number'), ...repoFlag(a), '--body', str(a, 'body', { required: true })],
  },
  {
    name: 'issue_edit',
    description: 'Edit an issue title/body and add or remove labels (gh issue edit).',
    inputSchema: {
      type: 'object',
      properties: { repo: REPO_PROP, number: NUM_PROP, title: { type: 'string' }, body: { type: 'string' }, addLabels: STR_ARRAY, removeLabels: STR_ARRAY },
      required: ['number'],
    },
    mutating: true,
    build(a) {
      const base = ['issue', 'edit', num(a, 'number'), ...repoFlag(a)];
      const argv = [...base];
      const title = str(a, 'title', { max: 256 });
      if (title !== undefined) argv.push('--title', title);
      const body = str(a, 'body', { allowEmpty: true });
      if (body !== undefined) argv.push('--body', body);
      for (const l of names(a, 'addLabels')) argv.push('--add-label', l);
      for (const l of names(a, 'removeLabels')) argv.push('--remove-label', l);
      if (argv.length === base.length) throw new Error('nothing to edit');
      return argv;
    },
  },
  {
    name: 'issue_close',
    description: 'Close an issue, optionally with a reason and comment (gh issue close).',
    inputSchema: {
      type: 'object',
      properties: { repo: REPO_PROP, number: NUM_PROP, reason: { type: 'string', enum: ['completed', 'not planned'] }, comment: { type: 'string' } },
      required: ['number'],
    },
    mutating: true,
    build(a) {
      const argv = ['issue', 'close', num(a, 'number'), ...repoFlag(a)];
      const reason = oneOf(a, 'reason', ['completed', 'not planned']);
      if (reason) argv.push('--reason', reason);
      const comment = str(a, 'comment');
      if (comment) argv.push('--comment', comment);
      return argv;
    },
  },
  {
    name: 'pr_list',
    description: 'List pull requests (gh pr list). Returns JSON.',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        state: { type: 'string', enum: ['open', 'closed', 'merged', 'all'] },
        search: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 200 },
      },
    },
    build(a) {
      const argv = ['pr', 'list', ...repoFlag(a), '--json', 'number,title,state,headRefName,author,url,isDraft,updatedAt'];
      const state = oneOf(a, 'state', ['open', 'closed', 'merged', 'all']);
      if (state) argv.push('--state', state);
      const search = str(a, 'search', { max: 1000 });
      if (search) argv.push('--search', search);
      return [...argv, ...limitFlag(a)];
    },
  },
  {
    name: 'pr_view',
    description: 'View one pull request including body, reviews and checks (gh pr view). Returns JSON.',
    inputSchema: { type: 'object', properties: { repo: REPO_PROP, number: NUM_PROP }, required: ['number'] },
    build: a => ['pr', 'view', num(a, 'number'), ...repoFlag(a), '--json', 'number,title,state,body,author,headRefName,baseRefName,reviewDecision,statusCheckRollup,comments,reviews,url'],
  },
];
