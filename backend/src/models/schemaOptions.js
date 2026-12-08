/** Common schema options: timestamps and a clean JSON shape (id instead of _id, no __v). */
export const baseSchemaOptions = {
  timestamps: true,
  toJSON: {
    versionKey: false,
    transform(_doc, ret) {
      ret.id = ret._id.toString();
      delete ret._id;
      delete ret.passwordHash;
      return ret;
    },
  },
};
