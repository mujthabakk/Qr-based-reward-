/** An expected failure with a stable code. The UI translates the code; `message` is the English fallback. */
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
