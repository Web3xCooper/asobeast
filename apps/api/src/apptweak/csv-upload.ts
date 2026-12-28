import {
  type CanActivate,
  type ExecutionContext,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  APPTWEAK_CSV_BODY_BYTES,
  APPTWEAK_CSV_BYTES,
  APPTWEAK_CSV_MAX_FILES,
} from '@asobeast/shared';
import type { Request } from 'express';
import { crc32 } from 'node:zlib';
import { fromBufferPromise } from 'yauzl';
import { AppTweakError } from './errors';

export interface CsvUpload {
  originalname: string;
  buffer: Buffer;
}

export class CsvLengthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const size = Number(request.headers['content-length']);
    if (
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > APPTWEAK_CSV_BODY_BYTES
    )
      throw new PayloadTooLargeException();
    return true;
  }
}

export const CsvFiles = FilesInterceptor('files', APPTWEAK_CSV_MAX_FILES, {
  limits: {
    fileSize: APPTWEAK_CSV_BYTES + 1,
    fields: 3,
    fieldSize: 256,
    fieldNameSize: 32,
  },
});

const MAX_EXPANDED = 48 * 1024 * 1024;
const MAX_ENTRIES = 64;

function check(condition: boolean): void {
  if (!condition) throw new AppTweakError('INVALID_CSV');
}

async function unzip(buffer: Buffer): Promise<CsvUpload[]> {
  const zip = await fromBufferPromise(buffer, {
    lazyEntries: true,
    strictFileNames: true,
  });
  const files: CsvUpload[] = [];
  let expanded = 0;
  try {
    check(zip.entryCount <= MAX_ENTRIES);
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileName;
      check(
        name.length <= 512 &&
          !name.includes('\0') &&
          !name.includes('\\') &&
          !name.startsWith('/') &&
          !name.includes(':') &&
          !name.split('/').includes('..'),
      );
      check(!entry.isEncrypted() && entry.externalFileAttributes >>> 28 !== 10);
      expanded += entry.uncompressedSize;
      check(
        entry.uncompressedSize <= APPTWEAK_CSV_BYTES &&
          expanded <= MAX_EXPANDED,
      );
      if (!/\.csv$/i.test(name) || name.startsWith('__MACOSX/')) continue;
      check(files.length < APPTWEAK_CSV_MAX_FILES);
      const stream = await zip.openReadStreamPromise(entry);
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of stream as AsyncIterable<Buffer>) {
        size += chunk.length;
        check(size <= entry.uncompressedSize);
        chunks.push(chunk);
      }
      const content = Buffer.concat(chunks);
      check(size === entry.uncompressedSize && crc32(content) === entry.crc32);
      files.push({ originalname: name, buffer: content });
    }
    return files;
  } finally {
    zip.close();
  }
}

export async function csvFiles(input: CsvUpload[] = []): Promise<CsvUpload[]> {
  check(input.length > 0 && input.length <= APPTWEAK_CSV_MAX_FILES);
  check(
    input.reduce((sum, file) => sum + file.buffer.length, 0) <=
      APPTWEAK_CSV_BYTES,
  );
  if (input.length === 1 && /\.zip$/i.test(input[0].originalname)) {
    try {
      const files = await unzip(input[0].buffer);
      check(files.length > 0);
      return files;
    } catch {
      throw new AppTweakError('INVALID_CSV');
    }
  }
  check(
    input.every(
      ({ originalname }) =>
        /\.csv$/i.test(originalname) && originalname.length <= 512,
    ),
  );
  return input;
}
