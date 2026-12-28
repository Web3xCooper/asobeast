import { useTranslations } from "next-intl";
import { InfoTip } from "@/components/ui/info-tip";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  POSITION_SHARES,
  UNSCORED_POPULARITY,
  VISIBILITY_GUIDE,
} from "./visibility-help";

export function VisibilityHelp({ note }: { note?: string }) {
  const workspaceText = useTranslations("workspace");
  const translate = useTranslations("appManagement");
  return (
    <InfoTip
      label={translate("visibilityHelpLabel")}
      title={translate("visibilityHelpTitle")}
      summary={translate("visibilityHelpSummary")}
    >
      <p className="text-muted-foreground">
        {workspaceText("visibilityHelpEachKeywordCountsInProportionTo")}
      </p>
      <Table className="text-caption">
        <TableCaption className="sr-only">
          {workspaceText("visibilityHelpShareOfAKeywordSPopularity")}
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">
              {workspaceText("visibilityHelpPosition")}
            </TableHead>
            <TableHead scope="col" className="text-right">
              {workspaceText("visibilityHelpCounts")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {POSITION_SHARES.map(({ position, share }) => (
            <TableRow key={position}>
              <TableCell className="numeric">{position}</TableCell>
              <TableCell className="text-right numeric">{share}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-muted-foreground">
        {workspaceText("unscoredVisibilityAKeywordWithoutAPopularityScore", {
          fallback: String(UNSCORED_POPULARITY),
        })}
      </p>
      {note ? <p className="text-muted-foreground">{note}</p> : null}
      <a
        href={VISIBILITY_GUIDE}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground link-underline"
      >
        {workspaceText("visibilityHelpReadTheFullCalculation")}
      </a>
    </InfoTip>
  );
}
