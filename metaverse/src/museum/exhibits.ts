// Representative artifacts of the four museum galleries (floor M1), each a real 3D scan published by
// the National Museum of Korea (국립중앙박물관 소장품 3D 데이터, 공공누리 제1유형: 출처표시), converted
// for the web (public/models/museum/*.glb: simplified, 2048 px WebP texture, real height, feet at y = 0).
// Facts (era, material, size, designation, text) come from the museum's collection pages.
// Positions are room-local (x along the room, z: -4.5 = back wall, +4.5 = corridor side).

export type Exhibit = {
  id: string; // GLB file name
  relic: number; // collection page id (relicId)
  name: string;
  era: string;
  material: string;
  size: string;
  designation?: string;
  no: string; // 소장품번호
  text?: string;
  x: number;
  z: number;
  /** pedestal height (m) */
  base: number;
  /** under a glass case (small objects) */
  glass?: boolean;
  /** turn (rad) so the front faces the visitor */
  ry?: number;
};

export type Gallery = { room: string; title: string; subtitle: string; floor: string; wall: string; dark?: boolean; exhibits: Exhibit[] };

export const SOURCE = "자료 출처: 국립중앙박물관 소장품 3D 데이터 · 공공누리 제1유형(출처표시)";
export const collectionUrl = (relic: number) => `https://www.museum.go.kr/MUSEUM/contents/M0505000000.do?schM=view&searchId=search&relicId=${relic}`;

export const GALLERIES: Gallery[] = [
  {
    room: "선사·고대관",
    title: "선사·고대관",
    subtitle: "신석기부터 삼국 시대까지",
    floor: "#cdbf9f",
    wall: "#e7dcc4",
    exhibits: [
      { id: "bitsal-togi", relic: 4328, name: "빗살무늬토기", era: "한국 - 신석기", material: "토제 - 연질", size: "현재높이 38.1cm", no: "신수22891", x: -5, z: -1, base: 0.6 },
      {
        id: "nonggyeong-cheonggi", relic: 1991, name: "농경문 청동기", era: "한국 - 초기철기", material: "금속 - 동합금", size: "길이 13.5cm", designation: "보물", no: "신수1794",
        text: "대전에서 출토되었다고 전해지는 농경문 청동기(農耕文 靑銅器)로 윗부분만 남아있다. 농경문 청동기에 그려져 있는 그림을 통해 농경과 관련된 제사를 지낼 때 사용되었던 의식용(儀式用) 도구로 여겨진다.",
        x: 0, z: -1, base: 1.0, glass: true,
      },
      { id: "sinchonri-geumdonggwan", relic: 4384, name: "나주 신촌리 금동관", era: "한국 - 삼국", material: "금속 - 금동", size: "길이 19cm, 높이 18.5cm", designation: "국보", no: "본관5860", x: 5, z: -1, base: 1.0, glass: true },
    ],
  },
  {
    room: "사유의 방",
    title: "사유의 방",
    subtitle: "두 점의 국보 반가사유상",
    floor: "#2b2723",
    wall: "#3b352f",
    dark: true,
    exhibits: [
      {
        id: "bangasayusang-83", relic: 4358, name: "금동 반가사유상", era: "한국 - 삼국", material: "금속 - 금동", size: "높이 81.5cm", designation: "국보", no: "본관2789",
        text: "왼쪽 무릎 위에 오른쪽 다리를 걸치고 오른쪽 손가락을 살짝 뺨에 댄 채 깊은 생각에 잠긴 보살상의 모습이다. 반가사유상은 인간의 생로병사를 고민하며 명상에 잠긴 싯다르타 태자의 모습에서 비롯한 것이다.",
        x: -1.8, z: -1.2, base: 0.45,
      },
      {
        id: "bangasayusang-78", relic: 1256, name: "금동 반가사유상", era: "한국 - 삼국", material: "금속 - 금동", size: "높이 90.8cm", designation: "국보", no: "덕수3312",
        text: "왼쪽 무릎 위에 오른쪽 다리를 걸치고 고개 숙인 얼굴의 뺨에 오른쪽 손가락을 살짝 대어 깊은 명상에 잠긴 모습의 반가사유상이다.",
        x: 1.8, z: -1.2, base: 0.45,
      },
    ],
  },
  {
    room: "청자실",
    title: "청자실",
    subtitle: "고려의 비색 청자",
    floor: "#c9c4b6",
    wall: "#dfe6e1",
    exhibits: [
      {
        id: "unhak-maebyeong", relic: 1126, name: "청자 상감 구름 학무늬 매병", era: "한국 - 고려", material: "도자기 - 청자", size: "높이 30cm", designation: "보물", no: "덕수2182",
        text: "부드러운 선 처리와 단정한 형태, 시원스럽게 펼쳐진 무늬, 비색(翡色)의 유약 등 어느 하나 흠잡을 데 없는 고려청자의 명품 중 명품이다.",
        x: -4.5, z: -1, base: 0.9, glass: true,
      },
      { id: "chilbo-hyangno", relic: 1227, name: "청자 투각 칠보무늬 향로", era: "한국 - 고려", material: "도자기 - 청자", size: "전체높이 15.3cm", designation: "국보", no: "덕수2990", x: 0, z: -1, base: 1.0, glass: true },
      { id: "chamoe-byeong", relic: 482, name: "청자 참외 모양 병", era: "한국 - 고려", material: "도자기 - 청자", size: "높이 22.7cm, 몸통지름 9.6cm", designation: "국보", no: "본관4254", x: 4.5, z: -1, base: 0.95, glass: true },
    ],
  },
  {
    room: "분청사기·백자실",
    title: "분청사기·백자실",
    subtitle: "조선의 백자",
    floor: "#d6d2c8",
    wall: "#f1eee6",
    exhibits: [
      { id: "dal-hangari", relic: 35862840, name: "백자 달항아리", era: "한국 - 조선", material: "도자기 - 백자", size: "높이 46cm, 몸통지름 46cm", no: "접수2084", x: -3, z: -1, base: 0.6 },
      { id: "podo-wonsungi-hangari", relic: 355, name: "백자 철화 포도 원숭이무늬 항아리", era: "한국 - 조선", material: "도자기 - 백자", size: "높이 30.8cm", designation: "국보", no: "본관2029", x: 3, z: -1, base: 0.75, glass: true },
    ],
  },
];

export const galleryOf = (room: string) => GALLERIES.find((g) => g.room === room);
