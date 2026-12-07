import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Forge3D Studio — Dual-Mode Asset Store (PostgreSQL <-> Local JSON fallback)
 */
export class AssetStore {
  constructor(jsonPath, pool = null) {
    this.jsonPath = jsonPath;
    this.pool = pool;
  }

  async _readJson() {
    try {
      return JSON.parse(await fs.readFile(this.jsonPath, 'utf8'));
    } catch {
      return [];
    }
  }

  async _writeJson(assets) {
    await fs.mkdir(path.dirname(this.jsonPath), { recursive: true });
    await fs.writeFile(this.jsonPath, JSON.stringify(assets, null, 2), 'utf8');
  }

  _rowToAsset(row) {
    return {
      id: row.id,
      workspaceId: row.workspace_id || 'ws_default',
      createdBy: row.created_by || 'Guest',
      name: row.name,
      engine: row.engine,
      quality: row.quality,
      polycount: Number(row.polycount || 0),
      topology: row.topology || 'quad',
      viewCount: Number(row.view_count || 1),
      filename: row.storage_key,
      modelUrl: row.model_url,
      previewImageUrl: row.preview_image_url || null,
      byteSize: Number(row.byte_size || 0),
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    };
  }

  async list(workspaceId = null) {
    if (this.pool) {
      const res = workspaceId
        ? await this.pool.query(
            `SELECT * FROM assets WHERE workspace_id = $1 ORDER BY created_at DESC`,
            [workspaceId],
          )
        : await this.pool.query(`SELECT * FROM assets ORDER BY created_at DESC`);
      return res.rows.map((r) => this._rowToAsset(r));
    }

    const all = await this._readJson();
    return workspaceId ? all.filter((a) => (a.workspaceId || 'ws_default') === workspaceId) : all;
  }

  async getById(id) {
    if (this.pool) {
      const res = await this.pool.query(`SELECT * FROM assets WHERE id = $1 LIMIT 1`, [id]);
      return res.rows[0] ? this._rowToAsset(res.rows[0]) : null;
    }

    const all = await this._readJson();
    return all.find((a) => a.id === id) || null;
  }

  async create(asset) {
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO assets
          (id, workspace_id, created_by, name, engine, quality, polycount, topology, view_count, storage_key, model_url, preview_image_url, byte_size, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           model_url = EXCLUDED.model_url,
           byte_size = EXCLUDED.byte_size`,
        [
          asset.id,
          asset.workspaceId || 'ws_default',
          asset.createdBy || 'Guest',
          asset.name,
          asset.engine,
          asset.quality,
          Number(asset.polycount || 0),
          asset.topology || 'quad',
          Number(asset.viewCount || 1),
          asset.filename,
          asset.modelUrl,
          asset.previewImageUrl || null,
          Number(asset.byteSize || 0),
          asset.createdAt || new Date().toISOString(),
        ],
      );
      return asset;
    }

    const all = await this._readJson();
    all.unshift(asset);
    await this._writeJson(all);
    return asset;
  }

  async remove(id) {
    if (this.pool) {
      await this.pool.query(`DELETE FROM assets WHERE id = $1`, [id]);
      return true;
    }

    const all = await this._readJson();
    await this._writeJson(all.filter((a) => a.id !== id));
    return true;
  }
}
