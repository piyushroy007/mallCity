import { Schema } from 'mongoose';
import { WEEKDAYS } from '@mallcity/shared';

export const geoPointSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
    },
    coordinates: {
      type: [Number],
      required: true,
    },
  },
  { _id: false },
);

export const addressDetailsSchema = new Schema(
  {
    street: {
      type: String,
      required: [true, 'Street address is required'],
      trim: true,
    },
    locality: {
      type: String,
      trim: true,
    },
    postalCode: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);

export const contactSchema = new Schema(
  {
    phone: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    website: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);

export const verificationSchema = new Schema(
  {
    source: {
      type: String,
      trim: true,
    },
    verifiedBy: {
      type: String,
      trim: true,
    },
    lastVerifiedAt: {
      type: Date,
    },
    reviewDueAt: {
      type: Date,
    },
  },
  { _id: false },
);

export const timeIntervalSchema = new Schema(
  {
    open: {
      type: String,
      required: true,
      trim: true,
    },
    close: {
      type: String,
      required: true,
      trim: true,
    },
    endsNextDay: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false },
);

export const weekdayScheduleSchema = new Schema(
  {
    day: {
      type: String,
      enum: [...WEEKDAYS],
      required: true,
    },
    isClosed: {
      type: Boolean,
      default: false,
    },
    intervals: {
      type: [timeIntervalSchema],
      default: [],
    },
  },
  { _id: false },
);

export const datedExceptionSchema = new Schema(
  {
    date: {
      type: String,
      required: true,
      trim: true,
    },
    isClosed: {
      type: Boolean,
      default: false,
    },
    intervals: {
      type: [timeIntervalSchema],
      default: [],
    },
    reason: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);
