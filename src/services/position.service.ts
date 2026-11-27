import { createSimpleMasterDataService } from "@/services/simple-master-data.service"

/** Position API (Laravel PositionController). Needs position.view / create / update / delete. */
export const positionService = createSimpleMasterDataService("/v1/master/positions")
