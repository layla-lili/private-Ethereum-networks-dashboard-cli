/**
 * File System Utilities
 * Handle reading/writing configuration files
 */

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

/**
 * Ensure directory exists
 */
export function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * Write genesis.json to file
 */
export function writeGenesisFile(genesisJson: string, filePath: string): void {
  try {
    ensureDir(path.dirname(filePath));
    fs.writeFileSync(filePath, genesisJson, "utf-8");
    logger.success(`Genesis written to ${filePath}`);
  } catch (error) {
    logger.error(`Failed to write genesis file: ${error}`);
    throw error;
  }
}

/**
 * Read genesis.json from file
 */
export function readGenesisFile(filePath: string): string {
  try {
    return fs.readFileSync(filePath, "utf-8");
  } catch (error) {
    logger.error(`Failed to read genesis file: ${error}`);
    throw error;
  }
}

/**
 * Check if file exists
 */
export function fileExists(filePath: string): boolean {
  return fs.existsSync(filePath);
}

/**
 * Delete file if exists
 */
export function deleteFile(filePath: string): void {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

/**
 * Get absolute path, creating config directory if needed
 */
export function getConfigPath(filename: string): string {
  const configDir = path.join(process.cwd(), "config");
  ensureDir(configDir);
  return path.join(configDir, filename);
}

/**
 * Get data path for volumes
 */
export function getDataPath(nodeName: string): string {
  const dataDir = path.join(process.cwd(), ".benchy-data");
  const nodeDir = path.join(dataDir, nodeName.toLowerCase());
  ensureDir(nodeDir);
  return nodeDir;
}

/**
 * Save node configurations to JSON
 */
export function saveNodeConfig(
  config: any,
  filename: string = "nodes-config.json",
): void {
  const filePath = getConfigPath(filename);
  const json = JSON.stringify(config, null, 2);
  writeGenesisFile(json, filePath);
}

/**
 * Load node configurations from JSON
 */
export function loadNodeConfig(filename: string = "nodes-config.json"): any {
  const filePath = getConfigPath(filename);
  const json = readGenesisFile(filePath);
  return JSON.parse(json);
}

/**
 * Clean up data directories
 */
export function cleanDataDirs(): void {
  const dataDir = path.join(process.cwd(), ".benchy-data");
  if (fs.existsSync(dataDir)) {
    fs.rmSync(dataDir, { recursive: true, force: true });
    logger.success(`Cleaned up data directories`);
  }
}
