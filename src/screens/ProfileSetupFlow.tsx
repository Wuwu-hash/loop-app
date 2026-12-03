import { useCallback, useState } from 'react';

import { RESUMING, useSaveSpot } from '../dev/resume';
import { pickPhoto } from '../lib/pickPhoto';
import { InterestsScreen } from './InterestsScreen';
import { NicknameScreen } from './NicknameScreen';
import { ProfilePictureScreen } from './ProfilePictureScreen';

export type Profile = {
  nickname: string;
  photo: string | null;
  interests: string[];
};

type Props = {
  /** Fires when they back out of the first step. */
  onExit: () => void;
  /** Fires with the finished profile, whether completed or skipped. */
  onDone: (profile: Profile) => void;
};

/**
 * The three profile-setup steps and the state that runs through them.
 *
 * The steps share one profile object rather than handing values forward, so
 * stepping back keeps whatever was already filled in.
 */
export function ProfileSetupFlow({ onExit, onDone }: Props) {
  const [step, setStep] = useState(() => (RESUMING?.stage === 'setup' ? RESUMING.step ?? 0 : 0));
  useSaveSpot(
    () => ({ step, label: ['Choosing a nickname', 'Adding a profile picture', 'Picking interests'][step] }),
    [step],
  );
  const [nickname, setNickname] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [interests, setInterests] = useState<string[]>([]);

  const back = useCallback(() => {
    setStep((s) => {
      if (s === 0) onExit();
      return Math.max(0, s - 1);
    });
  }, [onExit]);

  const next = useCallback(() => setStep((s) => s + 1), []);

  // Cancelling leaves whatever was already picked alone, so a mis-tap on the
  // "change pfp" button doesn't wipe the photo.
  const choosePhoto = useCallback(async () => {
    const uri = await pickPhoto();
    if (uri) setPhoto(uri);
  }, []);
  const finish = useCallback(
    () => onDone({ nickname, photo, interests }),
    [onDone, nickname, photo, interests],
  );

  const toggleInterest = useCallback(
    (tag: string) =>
      setInterests((list) =>
        list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag],
      ),
    [],
  );

  if (step === 0) {
    return (
      <NicknameScreen
        value={nickname}
        onChange={setNickname}
        onBack={back}
        onContinue={next}
      />
    );
  }

  if (step === 1) {
    return (
      <ProfilePictureScreen
        photo={photo}
        onPick={choosePhoto}
        onBack={back}
        onContinue={next}
      />
    );
  }

  return (
    <InterestsScreen
      picked={interests}
      onToggle={toggleInterest}
      onBack={back}
      onFinish={finish}
      onSkip={finish}
    />
  );
}
