class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }

  static badRequest(message, details) {
    return new ApiError(400, message, details);
  }

  static unauthorized(message) {
    return new ApiError(401, message || 'You need to log in first');
  }

  static forbidden(message) {
    return new ApiError(403, message || 'You are not allowed to do this');
  }

  static notFound(message) {
    return new ApiError(404, message || 'Resource not found');
  }

  static conflict(message, details) {
    return new ApiError(409, message, details);
  }
}

module.exports = ApiError;
