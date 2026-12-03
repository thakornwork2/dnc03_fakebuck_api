/** One Cloudinary transformation step, e.g. { width: 400, crop: 'fill' }. */
export type ImageTransformation = Record<string, string | number>;

export interface UploadImageOptions {
  /**
   * Full Cloudinary public_id (folder included), e.g.
   * `fakebuck/users/<id>/profile`. Uploading again with the same id replaces
   * the image.
   */
  publicId: string;
  /** Applied once at upload time; the stored image is the transformed one. */
  transformation?: ImageTransformation[];
}

export interface UploadedImage {
  /** https URL with a version (`/v<number>/`) that changes on every upload. */
  secureUrl: string;
}
