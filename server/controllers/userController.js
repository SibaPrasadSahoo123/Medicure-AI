import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";
import { auditService } from "../services/auditService.js";

export const listUsers = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.hospitalId) filter.hospitalId = req.query.hospitalId;

    const result = await paginate(User, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) throw ApiError.notFound("User not found");
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

export const deactivateUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { status: "inactive" },
      { new: true }
    );
    if (!user) throw ApiError.notFound("User not found");
    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "user.deactivate",
      targetType: "user",
      targetId: user._id,
    });
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};
