import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Poll Base44 for new deals every 2 minutes
crons.interval(
  "sync deals from Base44",
  { minutes: 2 },
  internal.sync.pollDeals
);

export default crons;
