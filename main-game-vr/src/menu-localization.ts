import { HOME_CONTENT, NAV_TABS, PLAY_CARDS, SETTINGS_CATEGORIES, SHOWCASE_CATEGORIES } from '../../shared/menu/content';
import { translate, type Locale } from '../../shared/menu/localization';
import { SHOWCASE_COPY } from '../../shared/showcase/catalog';

/** Stable IDs address native UIKit text, never translated action identifiers. */
export function questMenuLabels(locale: Locale): Record<string, string> {
  const source: Record<string, string> = {
    Showcase_Save_Label: SHOWCASE_COPY.save, Showcase_Generate_Label: SHOWCASE_COPY.newBattle,
    Showcase_Archive_Label: SHOWCASE_COPY.replays, Showcase_First_Label: SHOWCASE_COPY.first,
    Showcase_Last_Label: SHOWCASE_COPY.last, Showcase_Create_Label: SHOWCASE_COPY.newBattle,
    Showcase_Reload_Label: SHOWCASE_COPY.reloadArchive, Showcase_Retry_Label: SHOWCASE_COPY.retry,
    Showcase_DeleteCancel_Label: SHOWCASE_COPY.cancel, Showcase_DeleteConfirm_Label: SHOWCASE_COPY.confirmDelete,
    Showcase_EmptyTitle: SHOWCASE_COPY.emptyTitle, Showcase_EmptyBody: SHOWCASE_COPY.emptyBody,
    Btn_Back_Label: 'Back', Btn_ResetSettings_Label: 'Reset defaults', Btn_Pause_Label: 'Pause',
    Btn_Recenter_Label: 'Recenter', Btn_Exit_Label: 'Exit VR', Btn_VisitReplay_Label: 'Short visit',
    Btn_RetryCreature_Label: 'Retry creature', Btn_EnterVR_Label: 'Enter VR',
    Btn_Confirm_Label: 'Confirm', Btn_Cancel_Label: 'Cancel',
    Btn_StartVisit_Label: 'Start visit', Btn_SkipVisit_Label: 'Skip visit',
    Btn_VisitNext_Label: 'Next', Btn_VisitBack_Label: 'Previous', Btn_VisitFinish_Label: 'Finish visit',
    Btn_Resume_Label: 'Resume', Btn_PauseHome_Label: 'Home',
    Onboarding_Title: 'WELCOME TO CROWNFALL', Pause_Title: 'PAUSED',
    Onboarding_Body: 'Point and pinch, or touch a button. Start Classic or Local Duel in Play. Showcase holds exhibitions and replays.',
    Pause_Body: 'Take your time. Resume the menu, recenter the panel, or return Home.',
  };
  for (const tab of NAV_TABS) source[`Nav_${tab.aria}_Title`] = tab.label;
  for (const item of HOME_CONTENT) source[`Home_${item.action}_Title`] = item.title || '';
  for (const item of PLAY_CARDS) {
    source[`Play_${item.id}_Title`] = item.title;
    source[`Play_${item.id}_Subtitle`] = item.subtitle;
    if (item.description) source[`Play_${item.id}_Description`] = item.description;
  }
  for (const item of SHOWCASE_CATEGORIES) {
    source[`Showcase_${item.id}_Title`] = item.title;
    source[`Showcase_${item.id}_Subtitle`] = item.status;
    source[`Showcase_${item.id}_Description`] = item.description;
  }
  for (const category of SETTINGS_CATEGORIES) source[`Settings_${category}_Title`] = category.toUpperCase();
  return Object.fromEntries(Object.entries(source).map(([id, label]) => [id, translate(label, locale)]));
}
