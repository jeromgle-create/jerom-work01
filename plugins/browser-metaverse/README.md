# browser-metaverse 플러그인

브라우저에서 돌아가는 3D 멀티플레이 메타버스(학교·박물관·공원)를 처음부터 만드는 방법을 담은 Claude Code 스킬입니다. 자세한 내용은 `skills/browser-metaverse/SKILL.md`를 보세요. claude.ai에 올리는 `browser-metaverse.skill` 파일과 같은 내용입니다.

## 설치 (컴퓨터마다 한 번)

```
/plugin marketplace add jeromgle-create/jerom-work01
/plugin install browser-metaverse@jerom-skills
```

## 자동 업데이트 켜기

직접 추가한 플러그인 모음은 자동 업데이트가 기본으로 꺼져 있습니다. 한 번만 켜 두면, Claude Code를 시작할 때 새 버전을 받아 옵니다.

- `/plugin` → **Marketplaces** 탭 → `jerom-skills` 선택 → 자동 업데이트(auto-update) 켜기
- 업데이트가 들어오면 `Plugin updated: …` 안내가 나옵니다. `/reload-plugins`를 실행하거나 다시 시작하면 적용됩니다.

직접 받으려면: `/plugin marketplace update jerom-skills` 후 `/plugin` → **Installed** → `browser-metaverse` → **Update now**.

## 업데이트하는 쪽 (이 저장소)

스킬을 고치면 `plugin.json`과 `marketplace.json`의 `version`을 같은 값으로 올리고 푸시합니다. 버전이 그대로면 설치한 쪽에서 새 내용을 받지 못합니다.
