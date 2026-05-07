import fs from 'fs/promises';
import path from 'path';

const SKILLS_DIR = path.join(process.cwd(), 'skills');

export async function loadSkill(filename: string): Promise<string> {
  const filePath = path.join(SKILLS_DIR, filename);
  // Security: prevent path traversal
  if (!filePath.startsWith(SKILLS_DIR)) {
    throw new Error('Invalid skill file path');
  }
  return fs.readFile(filePath, 'utf-8');
}

export async function listSkills(): Promise<string[]> {
  try {
    const files = await fs.readdir(SKILLS_DIR);
    return files.filter(f => f.endsWith('.md'));
  } catch {
    return [];
  }
}
