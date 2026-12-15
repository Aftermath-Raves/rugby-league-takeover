import React from "react";
import RouteMessage from "./RouteMessage";

export default function UserNotRegisteredError() {
  return (
    <RouteMessage eyebrow="Account access" title="Access restricted">
      This account doesn’t have access to that page. Check the email you signed in with or contact the Takeover team for help.
    </RouteMessage>
  );
}
