import mongoose from 'mongoose';

export function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

export function validateObjectIdParam(paramName = 'id') {
  return (req, res, next) => {
    const val = req.params[paramName];
    if (!isValidObjectId(val)) {
      return res.status(400).json({
        success: false,
        message: `Invalid identifier format for "${paramName}".`,
      });
    }
    return next();
  };
}
