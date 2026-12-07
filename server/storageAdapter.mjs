import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Forge3D Studio — Pluggable Storage Adapter (Local Disk <-> Cloudflare R2 / AWS S3)
 * Uses pure Node.js AWS Signature Version 4 (zero external SDK dependency!).
 * Automatically uses R2/S3 when R2_ENDPOINT + R2_BUCKET + R2_ACCESS_KEY_ID + R2_SECRET_ACCESS_KEY are set;
 * otherwise stores seamlessly on local disk in storage/models/.
 */
export class StorageAdapter {
  constructor({ localDir, publicPrefix = '/storage/models' }) {
    this.localDir = localDir;
    this.publicPrefix = publicPrefix;
    this.endpoint = (process.env.R2_ENDPOINT || '').replace(/\/+$/, '');
    this.bucket = process.env.R2_BUCKET || '';
    this.accessKey = process.env.R2_ACCESS_KEY_ID || '';
    this.secretKey = process.env.R2_SECRET_ACCESS_KEY || '';
    this.publicBaseUrl = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
    this.region = process.env.R2_REGION || 'auto';
  }

  get isCloudEnabled() {
    return Boolean(this.endpoint && this.bucket && this.accessKey && this.secretKey);
  }

  get driverName() {
    return this.isCloudEnabled ? `s3-r2 (${this.bucket})` : 'local-disk';
  }

  _hmac(key, data) {
    return crypto.createHmac('sha256', key).update(data).digest();
  }

  _sha256Hex(data) {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  buildSigV4Headers({ method, keyPath, contentType = 'application/octet-stream', bodyBuffer }) {
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const urlObj = new URL(`${this.endpoint}/${this.bucket}/${keyPath}`);
    const payloadHash = this._sha256Hex(bodyBuffer);

    const canonicalHeaders = `content-type:${contentType}\nhost:${urlObj.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
    const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';
    const canonicalRequest = [
      method,
      urlObj.pathname,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const scope = `${dateStamp}/${this.region}/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, this._sha256Hex(canonicalRequest)].join('\n');

    const kDate = this._hmac(`AWS4${this.secretKey}`, dateStamp);
    const kRegion = this._hmac(kDate, this.region);
    const kService = this._hmac(kRegion, 's3');
    const kSigning = this._hmac(kService, 'aws4_request');
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

    return {
      url: urlObj.toString(),
      headers: {
        'Content-Type': contentType,
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': amzDate,
        Authorization: `AWS4-HMAC-SHA256 Credential=${this.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      },
    };
  }

  async putObject(filename, buffer, contentType = 'model/gltf-binary') {
    // Always keep a local copy for instant Blender Bridge & STL conversion
    await fs.mkdir(this.localDir, { recursive: true });
    const localPath = path.join(this.localDir, filename);
    await fs.writeFile(localPath, buffer);

    if (this.isCloudEnabled) {
      const { url, headers } = this.buildSigV4Headers({
        method: 'PUT',
        keyPath: filename,
        contentType,
        bodyBuffer: buffer,
      });
      const resp = await fetch(url, { method: 'PUT', headers, body: buffer });
      if (!resp.ok) {
        throw new Error(`R2/S3 upload failed (${resp.status}): ${await resp.text()}`);
      }
      const publicUrl = this.publicBaseUrl ? `${this.publicBaseUrl}/${filename}` : `${this.publicPrefix}/${filename}`;
      return { localPath, publicUrl, driver: 's3-r2' };
    }

    return { localPath, publicUrl: `${this.publicPrefix}/${filename}`, driver: 'local-disk' };
  }

  async deleteObject(filename) {
    const localPath = path.join(this.localDir, filename);
    await fs.unlink(localPath).catch(() => {});

    if (this.isCloudEnabled) {
      try {
        const { url, headers } = this.buildSigV4Headers({
          method: 'DELETE',
          keyPath: filename,
          contentType: 'application/octet-stream',
          bodyBuffer: Buffer.alloc(0),
        });
        await fetch(url, { method: 'DELETE', headers });
      } catch (e) {
        console.warn(`R2/S3 deleteObject(${filename}) warning:`, e.message);
      }
    }
  }
}

