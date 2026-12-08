import type { Server } from 'node:http';

export declare const VILLAGE_FOLDER: string;
export declare const VILLAGE_PORT: number;
export declare function villageAssetNames(): Promise<string[]>;
export declare function startPrivateVillageServer(options?: { host?: string; port?: number }): Promise<Server>;
