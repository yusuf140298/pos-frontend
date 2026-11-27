import { createSimpleMasterDataService } from "@/services/simple-master-data.service"

/** Job title API (Laravel JobTitleController). Needs job_title.view / create / update / delete. */
export const jobTitleService = createSimpleMasterDataService("/v1/master/job-titles")
