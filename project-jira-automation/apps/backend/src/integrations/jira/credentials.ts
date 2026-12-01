// Reads Jira credentials from the protected runtime environment. Values are returned to the caller
// only; errors name the missing variable and never echo a value.

export interface JiraCredentials {
  siteUrl: string;
  email: string;
  apiToken: string;
}

export class JiraCredentialsError extends Error {
  readonly missing: readonly string[];

  constructor(missing: readonly string[]) {
    super(`Jira credentials are missing: ${missing.join(', ')}`);
    this.name = 'JiraCredentialsError';
    this.missing = missing;
  }
}

export const readJiraCredentials = (env: NodeJS.ProcessEnv = process.env): JiraCredentials => {
  const siteUrl = env.JIRA_SITE_URL?.trim();
  const email = env.JIRA_EMAIL?.trim();
  const apiToken = env.JIRA_API_TOKEN?.trim();

  const missing = [
    ['JIRA_SITE_URL', siteUrl],
    ['JIRA_EMAIL', email],
    ['JIRA_API_TOKEN', apiToken],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name as string);
  if (missing.length > 0 || !siteUrl || !email || !apiToken) {
    throw new JiraCredentialsError(missing);
  }
  return { siteUrl, email, apiToken };
};
