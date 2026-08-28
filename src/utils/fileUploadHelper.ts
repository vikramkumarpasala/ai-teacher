import { UploadedAttachment } from '../types';

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

const CODE_EXTENSIONS = new Set([
  'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'c', 'cpp', 'h', 'hpp',
  'cs', 'rs', 'go', 'php', 'rb', 'swift', 'kt', 'sql', 'html', 'css',
  'scss', 'json', 'yaml', 'yml', 'xml', 'sh', 'bash', 'r', 'dart'
]);

const DOC_EXTENSIONS = new Set([
  'txt', 'md', 'csv', 'tsv', 'rtf', 'log', 'tex'
]);

export function getFileExtension(filename: string): string {
  const parts = filename.split('.');
  if (parts.length <= 1) return '';
  return parts.pop()?.toLowerCase() || '';
}

export function detectFileCategory(file: File): 'image' | 'document' | 'code' | 'pdf' | 'other' {
  if (file.type.startsWith('image/')) {
    return 'image';
  }
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    return 'pdf';
  }
  const ext = getFileExtension(file.name);
  if (CODE_EXTENSIONS.has(ext)) {
    return 'code';
  }
  if (DOC_EXTENSIONS.has(ext) || file.type.startsWith('text/')) {
    return 'document';
  }
  return 'other';
}

export async function readFileAttachment(file: File): Promise<UploadedAttachment> {
  const category = detectFileCategory(file);
  const id = `att_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const ext = getFileExtension(file.name);

  // 1. Image Files
  if (category === 'image') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // extract raw base64 part
        const base64Data = result.includes(',') ? result.split(',')[1] : result;
        resolve({
          id,
          name: file.name,
          size: file.size,
          type: file.type || `image/${ext || 'png'}`,
          mimeType: file.type || `image/${ext || 'png'}`,
          category: 'image',
          previewUrl: result,
          base64Data,
        });
      };
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  }

  // 2. PDF Files
  if (category === 'pdf') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const base64Data = result.includes(',') ? result.split(',')[1] : result;
        resolve({
          id,
          name: file.name,
          size: file.size,
          type: 'application/pdf',
          mimeType: 'application/pdf',
          category: 'pdf',
          previewUrl: result,
          base64Data,
        });
      };
      reader.onerror = () => reject(new Error('Failed to read PDF file'));
      reader.readAsDataURL(file);
    });
  }

  // 3. Text and Code Files
  if (category === 'code' || category === 'document') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = (reader.result as string) || '';
        const lines = text.split('\n').length;
        resolve({
          id,
          name: file.name,
          size: file.size,
          type: file.type || `text/${ext || 'plain'}`,
          mimeType: file.type || 'text/plain',
          category,
          textContent: text,
          lineCount: lines,
        });
      };
      reader.onerror = () => reject(new Error('Failed to read text file'));
      reader.readAsText(file);
    });
  }

  // 4. Other Files (read as text with fallback)
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = (reader.result as string) || '';
      resolve({
        id,
        name: file.name,
        size: file.size,
        type: file.type || 'application/octet-stream',
        mimeType: file.type || 'application/octet-stream',
        category: 'other',
        textContent: text,
        lineCount: text.split('\n').length,
      });
    };
    reader.onerror = () => {
      resolve({
        id,
        name: file.name,
        size: file.size,
        type: file.type || 'application/octet-stream',
        mimeType: file.type || 'application/octet-stream',
        category: 'other',
      });
    };
    reader.readAsText(file);
  });
}
