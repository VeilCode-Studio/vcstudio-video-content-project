export class SocialResearchError extends Error {
  constructor(
    public readonly code:
      | "access"
      | "expired"
      | "rate_limit"
      | "unavailable"
      | "conflict"
      | "configuration"
      | "invalid_input"
      | "permissions"
      | "not_found",
    message: string,
    public readonly providerCode?: number,
  ) {
    super(message);
    this.name = "SocialResearchError";
  }
}
