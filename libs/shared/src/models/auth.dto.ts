export interface AuthRequests {
  register: { name: string; email: string; password: string };
  login: { email: string; password: string };
  activate: { token: string };
  resendActivation: { email: string };
  requestReset: { email: string };
  reset: { token: string; newPassword: string };
}
