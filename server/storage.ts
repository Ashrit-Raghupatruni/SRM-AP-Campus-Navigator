import './env';
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const UPLOADS_BUCKET = 'uploads';

function createS3Client(): S3Client | null {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION || 'us-east-2';
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return new S3Client({
    region,
    endpoint,
    forcePathStyle: true, // Required for Neon Object Storage
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

export const s3Client = createS3Client();

export async function uploadContributionPhoto(
  key: string,
  body: Buffer,
  contentType: string
): Promise<{ key: string; bucket: string }> {
  if (!s3Client) {
    throw new Error('Neon Object Storage is not configured (missing AWS_* env vars).');
  }

  await s3Client.send(
    new PutObjectCommand({
      Bucket: UPLOADS_BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  return { key, bucket: UPLOADS_BUCKET };
}

export async function getPresignedUploadUrl(key: string, contentType: string): Promise<string> {
  if (!s3Client) {
    throw new Error('Neon Object Storage is not configured.');
  }
  return getSignedUrl(
    s3Client,
    new PutObjectCommand({
      Bucket: UPLOADS_BUCKET,
      Key: key,
      ContentType: contentType,
    }),
    { expiresIn: 300 }
  );
}

export async function getPresignedReadUrl(key: string): Promise<string> {
  if (!s3Client) {
    throw new Error('Neon Object Storage is not configured.');
  }
  return getSignedUrl(
    s3Client,
    new GetObjectCommand({
      Bucket: UPLOADS_BUCKET,
      Key: key,
    }),
    { expiresIn: 3600 }
  );
}

export async function verifyObjectExists(key: string): Promise<boolean> {
  if (!s3Client) return false;
  try {
    await s3Client.send(new HeadObjectCommand({ Bucket: UPLOADS_BUCKET, Key: key }));
    return true;
  } catch {
    return false;
  }
}
