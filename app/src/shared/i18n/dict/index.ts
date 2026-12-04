/** 영역별 사전을 하나로 합친다. 새 영역 파일을 만들면 여기에 한 줄 추가 */
import common from './common.ts'
import settings from './settings.ts'
import featuresA from './featuresA.ts'
import featuresB from './featuresB.ts'
import memory from './memory.ts'
import shell from './shell.ts'
import game from './game.ts'
import main from './main.ts'
import staff from './staff.ts'
import logs from './logs.ts'
import update from './update.ts'
import officeMsg from './officeMsg.ts'
import tools from './tools.ts'
import knowledge from './knowledge.ts'
import pack from './pack.ts'
import gallery from './gallery.ts'
import tutorial from './tutorial.ts'
import board from './board.ts'
import secretary from './secretary.ts'
import sceneExport from './sceneExport.ts'
import autonomy from './autonomy.ts'
import deskPet from './deskPet.ts'
import artifact from './artifact.ts'
import peer from './peer.ts'
import guideHint from './guideHint.ts'
import chatStatus from './chatStatus.ts'
import chatMessenger from './chatMessenger.ts'
import tokenSaving from './tokenSaving.ts'
import workspace from './workspace.ts'
import manualTemplates from './manualTemplates.ts'
import manualStart from './manualStart.ts'
import connect from './connect.ts'
import roleInfo from './roleInfo.ts'
import staffCard from './staffCard.ts'
import alertBar from './alertBar.ts'
import orgCard from './orgCard.ts'
import approvalTab from './approvalTab.ts'
import recordDay from './recordDay.ts'
import helpers from './helpers.ts'
import workStatus from './workStatus.ts'
import quickChat from './quickChat.ts'
import tuning from './tuning.ts'
import v2shell from './v2shell.ts'
import v2today from './v2today.ts'
import v2work from './v2work.ts'
import v2talk from './v2talk.ts'
import v2staff from './v2staff.ts'
import v2results from './v2results.ts'
import v2secretary from './v2secretary.ts'
import changeSummary from './changeSummary.ts'

export interface Entry {
  ko: string
  en: string
  ja: string
  zh: string
}

/** 영역별 조각 (같은 키가 두 파일에 있으면 테스트가 잡는다) */
export const DICT_PARTS = { common, settings, featuresA, featuresB, shell, game, main, staff, logs, update, tools, knowledge, pack, gallery, tutorial, board, secretary, sceneExport, autonomy, deskPet, artifact, peer, memory, guideHint, chatStatus, chatMessenger, tokenSaving, workspace, manualTemplates, manualStart, connect, roleInfo, staffCard, alertBar, orgCard, approvalTab, recordDay, officeMsg, helpers, workStatus, quickChat, tuning, v2shell, v2today, v2work, v2talk, v2staff, v2results, v2secretary, changeSummary }

export const DICT = { ...common, ...settings, ...featuresA, ...featuresB, ...shell, ...game, ...main, ...staff, ...logs, ...update, ...tools, ...knowledge, ...pack, ...gallery, ...tutorial, ...board, ...secretary, ...sceneExport, ...autonomy, ...deskPet, ...artifact, ...peer, ...memory, ...guideHint, ...chatStatus, ...chatMessenger, ...tokenSaving, ...workspace, ...manualTemplates, ...manualStart, ...connect, ...roleInfo, ...staffCard, ...alertBar, ...orgCard, ...approvalTab, ...recordDay, ...officeMsg, ...helpers, ...workStatus, ...quickChat, ...tuning, ...v2shell, ...v2today, ...v2work, ...v2talk, ...v2staff, ...v2results, ...v2secretary, ...changeSummary } satisfies Record<string, Entry>
export type TKey = keyof typeof DICT
