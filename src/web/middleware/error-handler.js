
function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: "یہ API راستہ موجود نہیں ہے۔"
  });
}

function errorHandler(error, req, res, next) {
  console.error("API Error:", error.message);

  if (res.headersSent) {
    return next(error);
  }

  res.status(error.statusCode || 500).json({
    success: false,
    message:
      process.env.NODE_ENV === "production"
        ? "سرور میں مسئلہ پیش آیا۔ دوبارہ کوشش کریں۔"
        : error.message
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
