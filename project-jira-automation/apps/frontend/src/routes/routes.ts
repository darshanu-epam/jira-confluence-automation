export interface RouteDefinition {
  path: string;
  label: string;
}

export const ROUTES: readonly RouteDefinition[] = [
  { path: '/', label: 'Report home' },
  { path: '/generate', label: 'Generate report' },
  { path: '/review', label: 'Review' },
  { path: '/commentary', label: 'Commentary' },
  { path: '/artifacts', label: 'Artifacts' },
  { path: '/configuration', label: 'Configuration' },
];
