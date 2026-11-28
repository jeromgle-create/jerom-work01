# 국립중앙박물관 3D 데이터 → 웹용 GLB

박물관 누리집(소장품 → 3D 데이터 검색)의 공개 3D 데이터(공공누리 제1유형, 출처표시)를
메타버스용 GLB로 바꾸는 스크립트입니다. 결과는 `public/models/museum/<이름>.glb`에 넣고
`src/museum/exhibits.ts`에 유물 정보(시대·재질·크기·지정·설명, 소장품 페이지에서 확인)와 위치를 적습니다.

```bash
export MUSEUM_WORK=/tmp/museum            # 작업 폴더 (내려받은 압축 파일이 큼: 유물당 15~100MB)
mkdir -p $MUSEUM_WORK/tools && cp build.mjs $MUSEUM_WORK/tools/
(cd $MUSEUM_WORK/tools && npm init -y >/dev/null && npm i obj2gltf@3 @gltf-transform/cli@4)
./convert.sh <파일ID> <이름> <실제높이m|0> [위쪽축 z|y] [단순화오차]
# 예: ./convert.sh 34914 bangasayusang-83 0.815
```

- 파일ID: 목록의 내려받기 링크 `/afile/fileDownloadById/<파일ID>`. 접속에는 `www.museum.go.kr` 허용이 필요합니다.
- 압축 안의 OBJ(+8k JPEG 텍스처)를 씁니다. OBJ가 안쪽 압축에 들어 있는 경우도 처리합니다. PLY·STL만 있는 유물은 색이 없어 쓰지 않습니다.
- 스캔 단위는 mm, 위쪽 축은 보통 Z입니다. 결과 `size`의 세 번째 값(깊이)이 높이보다 크면 위쪽 축이 Y인 파일이니 `y`로 다시 돌립니다.
- 삼각형 5만 개, 텍스처 2048px WebP, meshopt 압축으로 유물당 0.3~1.3MB가 됩니다. 단순화가 안 되는 파일(텍스처 이음새가 많은 스캔)은 대략 단순화를 쓰는데, 무늬가 깨지면 `NOSLOPPY=1`로 다시 돌립니다.
- 소장품번호와 파일 안 이름(예: `bon002789`=본관2789)이 맞는지 확인합니다. 다른 유물이 들어 있는 파일도 있었습니다.
