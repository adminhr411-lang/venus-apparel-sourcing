export function usernameToEmail(value: string) {
  const username = value.trim().toLowerCase();
  if (username === 'owner') return 'owner@venusapparelsourcing.com';
  return `${username}@users.venusapparelsourcing.com`;
}
