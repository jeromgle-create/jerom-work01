---
name: hwpx-form
description: PDF·이미지로 된 공문 서식(별지 서식, 신청서, 서약서, 신고서, 관리대장, 출입증 카드 등)을 한글(아래아한글)에서 열고 고쳐 쓸 수 있는 .hwpx 파일로 다시 만드는 방법. python-hwpx로 표·셀 합치기·음영·테두리·행 높이·가로 용지를 만들고 hwpx-validate로 검사한다. 사용자가 "한글 파일로", "hwp로 만들어 줘", "hwpx", "서식을 편집 가능하게", "별지 서식", "양식을 한글로 옮겨 줘", "학교명은 비워 두고" 같은 말을 하거나, 웹사이트에 서식 내려받기(한글) 버튼을 붙이려 할 때 사용한다. 한글 프로그램 없이 리눅스에서 동작한다.
---

# 서식 → 한글(hwpx) 파일

PDF로 된 공문 서식을 보고, 같은 문구·같은 칸 구성의 **편집 가능한 .hwpx**를 코드로 만든다.
.hwp(옛 바이너리)는 만들 수 없다. 한글 2014 이상은 .hwpx를 그대로 연다.

## 준비

```bash
python3 -m venv hvenv && hvenv/bin/pip install python-hwpx   # 7.0.3에서 확인
```

CLI: `hwpx-validate 파일.hwpx`, `hwpx-validate-package 파일.hwpx` (둘 다 통과해야 함).

## 순서

1. **원본을 읽는다.** PDF 해당 쪽의 글자를 그대로 옮겨 적는다(pypdf로 텍스트 추출 + 쪽 이미지 확인). 문구를 바꾸거나 다듬지 않는다. 학교명·기관명 등 비울 곳은 원본처럼 `○○`로 둔다.
2. **칸 구성을 정한다.** 원본 표를 행×열 격자로 그려 보고, 합칠 셀(가로·세로)을 목록으로 적는다. 열 너비는 비율(weights)로 잡는다.
3. **시범 1개를 먼저 만든다.** 가장 복잡한 서식 하나를 만들어 사용자에게 보내 한글에서 열리는지 확인받는다. 여기서는 화면으로 볼 방법이 없다(LibreOffice는 hwpx를 못 연다).
4. **나머지를 같은 방식으로 만든다.** `scripts/example_school_forms.py`의 도우미 함수를 가져다 쓴다.
5. **검사한다.** `doc.validate()` + 두 CLI. 가로 용지는 `section0.xml`의 `pagePr`로 확인(아래 함정 참고).
6. **사용자에게 보낸다.** 파일 이름은 `별지 제N호 서식이름.hwpx`처럼 알아보기 쉽게. 웹사이트에 올릴 때는 `public/…/form-N.hwpx`처럼 ASCII 이름이 안전하다.

## API 요약 (python-hwpx)

| 할 일 | 코드 |
|---|---|
| 새 문서 | `doc = HwpxDocument.new()` |
| 가로 A4 | `doc.page.setup(paper_size="A4", orientation="landscape", margins_mm={"left":15,"right":15,"top":15,"bottom":15})` |
| 문단 | `p = doc.add_paragraph("텍스트")`, `p.alignment = "CENTER"` |
| 서식 있는 글자 | `p = doc.add_paragraph(""); p.add_run("제목", bold=True, size=18, underline=True)` |
| 표 | `tb = doc.add_table(행, 열)` |
| 열 너비·표 너비 | `tb.set_column_widths([9,13,22])`, `tb.set_width(42000)` (HWPUNIT, 1mm ≈ 283.465) |
| 셀 글자(여러 줄) | `tb.set_cell_text(r, c, "줄1\n줄2", split_paragraphs=True)` |
| 음영 | `tb.set_cell_shading(r, c, "#FFFFCC")` |
| 세로 가운데 | `tb.cell(r, c).vertical_alignment = "CENTER"` |
| 셀 안 문단 | `for p in tb.cell(r, c).paragraphs: p.alignment = "CENTER"` |
| 일부 굵게·크게 | `p.format_range(0, 길이, bold=True, size=16)` |
| 셀 합치기 | `tb.merge_cells(r1, c1, r2, c2)` — 글자를 다 넣은 **뒤에** 합친다 |
| 행 높이 | `tb.set_row_heights([2400]*7 + [22000])` |
| 테두리 | `tb.set_borders(border_width_mm=0.12)` 후 `tb.set_borders(border_width_mm=0.4, inner=False)`로 바깥 굵게 |
| 일부 테두리 없애기 | `tb.set_borders("A2:B2", line_type="NONE")` |
| 검사·저장 | `doc.validate()`, `doc.save("out.hwpx")` |

## 서식 종류별 본보기 (`scripts/example_school_forms.py`)

- **신청서·신고서**(form3, form5, form6): 왼쪽 라벨 칸은 음영 + 가운데, 마지막 행 하나를 가로로 전부 합쳐 첨부 목록·서약 문구·날짜·`(인)`·`○ ○ 학 교 장   귀 하`를 넣는다.
- **서약서**(form4): 1×1 표에 본문을 넣고, 서약자 줄과 `귀 하`는 표 밖 문단으로.
- **카드형 출입증**(form1, form2): `card_pair`(명함 크기 앞/뒷면 나란히), `card_stack`(가로로 긴 차량증 위아래). 실제 크기(mm)로 칸을 잡고 아래에 `앞면(5.35cm × 8.6cm)` 같은 설명을 단다.
- **관리대장**(form7, form8): `ledger` — 가로 용지, 머리글 3줄(분류 → 항목 → 일반/차량), 번호만 채운 빈 행 13개.

## 함정

- `paragraph.text`가 str이 아닐 수 있다 → 길이는 `len(str(p.text))` (`para_len` 도우미).
- 가로 용지는 `width`/`height`를 바꾸지 않고 `landscape="NARROWLY"`로 표시된다. 세로는 `"WIDELY"`. 한글의 관례이므로 정상이다.
- 합친 셀 범위에 있던 다른 셀 글자는 사라진다. 합칠 범위의 왼쪽 위 셀에만 글자를 넣는다.
- 표 텍스트 확인은 `hwpx.tools.exporter.table_grid_text(table)`.
- 화면 확인은 반드시 사용자가 한글에서 한다. 깨졌다고 하면 서식 번호를 물어 그 함수만 고친다.

## 웹사이트에 붙일 때

- `<a href="/forms/form-N.hwpx">한글</a>` 처럼 평범한 링크로 둔다. 브라우저는 hwpx를 못 보여 주므로 자동으로 내려받는다(`application/octet-stream`).
- `download="한글 이름.hwpx"` 속성은 브라우저에 따라 이름이 깨질 수 있어 쓰지 않았다.
- PDF 버튼은 `target="_blank"`로 새 창에서 열어 인쇄하게 하고, 한글 버튼과 나란히 둔다(좁은 화면에서는 위아래).
