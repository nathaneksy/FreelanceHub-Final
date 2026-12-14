export const recoveryCookie = "fh_password_recovery";
export const resetPasswordPath = "/reset-password";

export async function verifiedRecoverySession(auth, user, jwt) {
  if (!auth || !user) return null;
  const { data, error } = await auth.getClaims(jwt);
  const claims = data?.claims;
  return !error &&
    claims?.sub === user.id &&
    typeof claims.session_id === "string" &&
    claims.session_id
    ? claims.session_id
    : null;
}
