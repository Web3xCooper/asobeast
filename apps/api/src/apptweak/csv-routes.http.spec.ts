import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import {
  APPTWEAK_ROUTES,
  type AppTweakCsvConfirmation,
} from '@asobeast/shared';
import request from 'supertest';
import { OwnerGuard } from '../auth/guards/owner.guard';
import { AppTweakController } from './apptweak.controller';
import { AppTweakFetchService } from './fetch.service';
import { AppTweakImportService } from './import.service';
import { AppTweakConnectionService } from './connection.service';
import { BudgetStore } from './budget.store';
import { CsvImportService } from './csv-import.service';
import { AppTweakQueue } from './queue';
import { AppTweakSavedDataService } from './saved-data.service';
import { AppTweakUsageService } from './usage.service';

const fixture = Buffer.from('Keyword,Volume\nhabit,30');
const previewId = 'f'.repeat(64);
const { csvPreview, csvImport } = APPTWEAK_ROUTES;
const csv = {
  preview: jest.fn(),
  import: jest.fn<Promise<unknown>, [AppTweakCsvConfirmation, unknown]>(),
};
const owner = jest.fn();
let app: INestApplication;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [AppTweakController],
    providers: [
      ...[
        AppTweakFetchService,
        AppTweakImportService,
        AppTweakConnectionService,
        BudgetStore,
        AppTweakQueue,
        AppTweakSavedDataService,
        AppTweakUsageService,
      ].map((provide) => ({ provide, useValue: {} })),
      { provide: CsvImportService, useValue: csv },
    ],
  })
    .overrideGuard(OwnerGuard)
    .useValue({ canActivate: owner })
    .compile();
  app = module.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
});

afterAll(() => app?.close());
beforeEach(() => {
  jest.clearAllMocks();
  owner.mockReturnValue(true);
});

it('accepts multipart preview and confirm on the contract paths', async () => {
  csv.preview.mockResolvedValue({ previewId, estimatedCredits: '0' });
  csv.import.mockResolvedValue({ creditCost: '0', tracked: 0 });
  await request(app.getHttpServer())
    .post(csvPreview.path)
    .field('appId', 'app')
    .attach('files', fixture, 'keywords.csv')
    .expect(200, { previewId, estimatedCredits: '0' });
  expect(csv.preview).toHaveBeenCalledWith('app', [
    {
      fieldname: 'files',
      originalname: 'keywords.csv',
      encoding: '7bit',
      mimetype: 'text/csv',
      buffer: fixture,
      size: fixture.length,
    },
  ]);
  await request(app.getHttpServer())
    .post(csvImport.path)
    .field('appId', 'app')
    .field('previewId', previewId)
    .field('trackKeywords', 'false')
    .attach('files', fixture, 'keywords.csv')
    .expect(200, { creditCost: '0', tracked: 0 });
  expect(csv.import.mock.calls[0][0]).toMatchObject({
    appId: 'app',
    previewId,
    trackKeywords: false,
  });
});

it('applies the owner guard before asking the CSV service to preview', async () => {
  owner.mockReturnValue(false);
  await request(app.getHttpServer())
    .post(csvPreview.path)
    .field('appId', 'app')
    .attach('files', fixture, 'keywords.csv')
    .expect(403);
  expect(csv.preview).not.toHaveBeenCalled();
});

it('documents the multipart endpoints', () => {
  const doc = SwaggerModule.createDocument(app, new DocumentBuilder().build());
  expect(doc.paths[csvPreview.path].post?.requestBody).toMatchObject({
    content: {
      'multipart/form-data': { schema: { required: ['appId', 'files'] } },
    },
  });
  expect(doc.paths[csvImport.path].post?.requestBody).toMatchObject({
    content: {
      'multipart/form-data': {
        schema: { required: ['appId', 'files', 'previewId', 'trackKeywords'] },
      },
    },
  });
});
