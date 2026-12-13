import { Schema, model, Document, Types } from 'mongoose';
import { MallDTO } from '@mallcity/shared';

export interface MallDocument extends Document, Omit<MallDTO, 'id' | '_id' | 'cityId'> {
  cityId?: Types.ObjectId;
}

const mallSchema = new Schema<MallDocument>(
  {
    name: {
      type: String,
      required: [true, 'Mall name is required'],
      trim: true,
    },
    cityId: {
      type: Schema.Types.ObjectId,
      ref: 'City',
    },
    city: {
      type: String,
      required: [true, 'City name is required'],
      trim: true,
    },
    cityCode: {
      type: Number,
      required: [true, 'City code is required'],
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
    },
    noOffloor: {
      type: Number,
      required: [true, 'Number of floors is required'],
      min: 1,
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
    },
    mallImg: {
      type: String,
      required: [true, 'Mall image is required'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret: any) => {
        ret.id = ret._id ? ret._id.toString() : '';
        if (ret.cityId) {
          ret.cityId = ret.cityId.toString();
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

mallSchema.index({ cityId: 1, name: 1 });
mallSchema.index({ city: 1, name: 1 });

export const MallModel = model<MallDocument>('Mall', mallSchema);
