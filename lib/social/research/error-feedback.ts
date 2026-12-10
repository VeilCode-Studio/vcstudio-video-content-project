export function researchErrorFeedback(message: string, errorCode?: string) {
  const reference = message.match(
    /Support reference: ([a-zA-Z0-9_-]{1,100})(?:\s|$)/,
  )?.[1];
  const code =
    errorCode ??
    (/expired|authorize Meta research access first/i.test(message)
      ? "expired"
      : /App Review|public.content|permissions.*access|granted access/i.test(
            message,
          )
        ? "permissions"
        : /not find or expose|not found/i.test(message)
          ? "not_found"
          : /limit|recently|Wait at least/i.test(message)
            ? "rate_limit"
            : /homepage link|Page name|HTTPS Facebook|Page link/i.test(message)
              ? "invalid_input"
              : /rejected the research request|configured|disabled/i.test(
                    message,
                  )
                ? "configuration"
                : "unavailable");
  const details: Record<string, { title: string; nextStep: string }> = {
    access: {
      title: "Research permission needed",
      nextStep:
        "Sign in to the correct workspace. An owner or editor can search and refresh research accounts.",
    },
    expired: {
      title: "Reconnect Meta research",
      nextStep:
        "The workspace owner can reconnect research access, then try again. Publishing connections are separate.",
    },
    permissions: {
      title: "Meta research access is restricted",
      nextStep:
        "The workspace owner needs to check the app’s research permissions and public-content approval. Repeated retries or reconnecting alone will not unlock competitor posts.",
    },
    not_found: {
      title: "This account could not be verified",
      nextStep:
        "Check the public Page or professional account and search again. Meta does not always distinguish a missing account from one it will not let this app read.",
    },
    invalid_input: {
      title: "Check the Facebook Page link",
      nextStep:
        "Paste the Page homepage link or search by its displayed name. Do not use a link to a post, Reel, group or shared video.",
    },
    rate_limit: {
      title: "Research is temporarily rate limited",
      nextStep:
        "Wait before trying again. There is no background retry, and your saved observations are preserved.",
    },
    configuration: {
      title: "Research needs an application check",
      nextStep:
        "Share the support reference with the workspace owner. Changing the Page ID or repeatedly reconnecting may not resolve an API configuration problem.",
    },
    conflict: {
      title: "Research changed during this request",
      nextStep:
        "Refresh the page and review the current account before trying again. Previous observations remain saved.",
    },
    unavailable: {
      title: "Research could not finish",
      nextStep:
        "Try again later. Your account and previous observations are preserved; no empty report has replaced them.",
    },
  };
  return {
    ...(details[code] ?? details.unavailable),
    code,
    reference,
    message: message.replace(
      /\s*Support reference: [a-zA-Z0-9_-]{1,100}\s*$/,
      "",
    ),
  };
}
