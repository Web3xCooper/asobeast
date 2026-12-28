import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type ApiTokenScope,
  RankingSeries,
  SerpMovers,
} from '@asobeast/shared';
import { CurrentTokenScope } from '../auth/decorators/current-token-scope.decorator';
import { RankingHistoryQueryDto } from './dto/ranking-history-query.dto';
import { SerpMoversQueryDto } from './dto/serp-movers-query.dto';
import { RankingsService } from './rankings.service';
import { SerpService } from './serp.service';

@ApiTags('rankings')
@Controller('apps')
export class RankingsController {
  constructor(
    private readonly rankings: RankingsService,
    private readonly serp: SerpService,
  ) {}

  @Get(':id/rankings')
  @ApiOperation({
    summary: 'Ranking history series for an app',
    description:
      "Each point carries resultCount, a field whose only message is that the day's search listed no apps: 0 means the store lists no apps for this search, every other value repeats the depth of the same point, and null means the count was not recorded.",
  })
  history(
    @Param('id') id: string,
    @Query() query: RankingHistoryQueryDto,
    @CurrentTokenScope() tokenScope?: ApiTokenScope,
  ): Promise<RankingSeries> {
    return this.rankings.history(id, query, tokenScope === undefined);
  }

  @Get(':id/serp-movers')
  @ApiOperation({
    summary: 'Apps that broke into the top 10 for tracked keywords',
  })
  serpMovers(
    @Param('id') id: string,
    @Query() query: SerpMoversQueryDto,
  ): Promise<SerpMovers> {
    return this.serp.serpMovers(id, query);
  }
}
