import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Poll Base44 for new deals every 2 minutes
crons.interval(
  "sync deals from Base44",
  { minutes: 2 },
  internal.sync.pollDeals
);

// AI deal scoring every 5 minutes (~30 deals per run)
crons.interval(
  "AI deal scoring",
  { minutes: 5 },
  internal.aiScoring.scoreDeals,
  { chain: false }
);

export default crons;
