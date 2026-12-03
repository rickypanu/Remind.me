import React, { useEffect } from "react";
import { Navigate, useParams } from "react-router-dom";
import { isLoggedIn } from "../../utils/auth";
import { savePendingGroup } from "../../utils/invite";

/** /groups/join/CODE: signed in, go straight to the Groups page; otherwise keep the code until after sign-up. */
export default function GroupJoinLink() {
  const { code } = useParams();
  const valid = /^[A-Za-z0-9]{4,16}$/.test(code || "");
  const signedIn = isLoggedIn(); // a refresh token alone still counts: the API renews the access token
  useEffect(() => {
    if (valid && !signedIn) savePendingGroup(code);
  }, [valid, signedIn, code]);
  if (!valid) return <Navigate to="/" replace />;
  return <Navigate to={signedIn ? `/groups?code=${code.toUpperCase()}` : "/register"} replace />;
}
