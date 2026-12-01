import sectionFeatureGrid from './sectionFeatureGrid'
import sectionStats from './sectionStats'
import sectionSteps from './sectionSteps'
import sectionLeadCapture from './sectionLeadCapture'
import canvasTagGroup from './canvasTagGroup'
import canvasProofCards from './canvasProofCards'
import sectionBlock from './sectionBlock'
import {lifeCanvasBrickTypes} from './life-canvas-bricks'

export {lifeCanvasBrickTypes}
export {sectionFeatureGrid, sectionStats, sectionSteps, sectionLeadCapture, canvasTagGroup, canvasProofCards, sectionBlock}

export const buyforyousSectionTypes = [
  ...lifeCanvasBrickTypes,
  sectionFeatureGrid,
  sectionStats,
  sectionSteps,
  sectionLeadCapture,
  canvasTagGroup,
  canvasProofCards,
  sectionBlock,
]
