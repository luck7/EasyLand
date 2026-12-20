import { useState, type FormEvent } from 'react';

interface ProfileBarProps {
  profile: { name: string } | null;
  favoriteCount: number;
  onSetProfile: (name: string) => void;
  onClearProfile: () => void;
}

/**
 * 本地档案条（Phase 5）：昵称建档 / 收藏计数 / 退出。
 * 明确标注「本地」——无服务器同步（见 ROADMAP Phase 5 范围决策）。
 */
export function ProfileBar({
  profile,
  favoriteCount,
  onSetProfile,
  onClearProfile,
}: ProfileBarProps) {
  const [name, setName] = useState('');

  if (!profile) {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      if (!name.trim()) return;
      onSetProfile(name);
      setName('');
    };
    return (
      <form className="profile-bar" onSubmit={submit} aria-label="建立本地档案">
        <input
          type="text"
          value={name}
          maxLength={16}
          placeholder="昵称（本地档案）"
          aria-label="档案昵称"
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" disabled={!name.trim()}>
          建档
        </button>
      </form>
    );
  }

  return (
    <div className="profile-bar" aria-label="本地档案">
      <span className="profile-name" title="本地档案 · 无服务器同步">
        {profile.name}
      </span>
      <span className="profile-fav" aria-label={`收藏 ${favoriteCount} 个`}>
        ★ {favoriteCount}
      </span>
      <button type="button" className="link" onClick={onClearProfile} title="退出本地档案">
        退出
      </button>
    </div>
  );
}
