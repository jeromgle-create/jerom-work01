"""실제 예시: 학교 출입증 가이드라인 별지 제1~8호를 .hwpx로 만든다.

쓰는 법: python example_school_forms.py <출력폴더>
새 서식을 만들 때는 위쪽 도우미 함수(new_doc, label_cells, frame, card_pair, card_stack, ledger)를
그대로 가져다 쓰고, form3(신청서), form5(신고서), form7(대장)을 본보기로 삼는다.
"""
import sys
from pathlib import Path
from hwpx import HwpxDocument

MM = 283.465  # HWPUNIT per mm
YEL, GRY, CYN = "#FFFFCC", "#D9D9D9", "#DDF4F8"
SEAL = "○○학교장 (직인)"
TO = "○ ○ 학 교 장   귀 하"


def new_doc(label, title, landscape=False):
    doc = HwpxDocument.new()
    if landscape:
        doc.page.setup(paper_size="A4", orientation="landscape", margins_mm={"left": 15, "right": 15, "top": 15, "bottom": 15})
    doc.add_paragraph(label)
    t = doc.add_paragraph("")
    t.add_run(title, bold=True, size=18, underline=True)
    t.alignment = "CENTER"
    doc.add_paragraph("")
    return doc


def label_cells(tb, coords, color):
    for r, c in coords:
        tb.set_cell_shading(r, c, color)
        cell = tb.cell(r, c)
        cell.vertical_alignment = "CENTER"
        for p in cell.paragraphs:
            p.alignment = "CENTER"


def frame(tb):
    tb.set_borders(border_width_mm=0.12)
    tb.set_borders(border_width_mm=0.4, inner=False)


def para_len(p):
    t = p.text
    return len(t if isinstance(t, str) else str(t))


def card_pair(doc, front, back, w_mm, h_mm, captions, color, front_big=(), back_big=()):
    """앞면·뒷면 카드를 실제 크기 칸으로 나란히(또는 위아래로) 놓는다."""
    tb = doc.add_table(2, 2)
    tb.set_column_widths([1, 1])
    tb.set_width(int(w_mm * 2 * MM))
    tb.set_row_heights([int(h_mm * MM), 1400])
    tb.set_cell_text(0, 0, "\n".join(front), split_paragraphs=True)
    tb.set_cell_text(0, 1, "\n".join(back), split_paragraphs=True)
    tb.set_cell_text(1, 0, captions[0])
    tb.set_cell_text(1, 1, captions[1])
    for c in (0, 1):
        tb.set_cell_shading(0, c, color)
        cell = tb.cell(0, c)
        cell.vertical_alignment = "CENTER"
        for p in cell.paragraphs:
            p.alignment = "CENTER"
        cap = tb.cell(1, c)
        for p in cap.paragraphs:
            p.alignment = "CENTER"
    for i, size in front_big:
        p = tb.cell(0, 0).paragraphs[i]
        p.format_range(0, para_len(p), bold=True, size=size)
    for i, size in back_big:
        p = tb.cell(0, 1).paragraphs[i]
        p.format_range(0, para_len(p), bold=True, size=size)
    tb.set_borders(border_width_mm=0.3)
    tb.set_borders("A2:B2", line_type="NONE")
    return tb


def card_stack(doc, front, back, w_mm, h_mm, color, captions, front_big=(), back_big=()):
    """가로로 긴 차량 출입증 앞면·뒷면을 위아래로 놓는다."""
    tb = doc.add_table(4, 1)
    tb.set_width(int(w_mm * MM))
    tb.set_row_heights([int(h_mm * MM), 1400, int(h_mm * MM), 1400])
    for r, lines in ((0, front), (2, back)):
        tb.set_cell_text(r, 0, "\n".join(lines), split_paragraphs=True)
        tb.set_cell_shading(r, 0, color)
        cell = tb.cell(r, 0)
        cell.vertical_alignment = "CENTER"
        for p in cell.paragraphs:
            p.alignment = "CENTER"
    tb.set_cell_text(1, 0, captions[0])
    tb.set_cell_text(3, 0, captions[1])
    for r in (1, 3):
        for p in tb.cell(r, 0).paragraphs:
            p.alignment = "CENTER"
    for i, size in front_big:
        p = tb.cell(0, 0).paragraphs[i]
        p.format_range(0, para_len(p), bold=True, size=size)
    for i, size in back_big:
        p = tb.cell(2, 0).paragraphs[i]
        p.format_range(0, para_len(p), bold=True, size=size)
    tb.set_borders(border_width_mm=0.3)
    tb.set_borders("A2:A2", line_type="NONE")
    tb.set_borders("A4:A4", line_type="NONE")
    return tb


RULES = [
    "교내에서는 항상 출입증을 패용해 주시기 바랍니다.",
    "방문객은 교내 출입 관련 규정을 준수해야 하며, 관리자의 지시에 따라야 합니다.",
    "방문증은 본인 이외는 양도 또는 대여할 수 없습니다.",
    "방문증을 분실하였을 경우에는 경비실 등에 알려주시기 바랍니다.",
    "퇴교시에는 본 방문증을 반드시 반납 후, 퇴교해주시기 바랍니다.",
]
CAR_RULES = ["차량 출입증은 차량의 우측 하단에 부착해주시기 바랍니다."] + [
    "방문객은 교내 출입 관련 규정을 준수해야 하며, 관리자의 지시에 따라야 합니다.",
    "방문증은 본인 이외는 양도 또는 대여할 수 없습니다.",
    "방문증을 분실하였을 경우에는 경비실 등에 알려주시기 바랍니다.",
    "퇴교시에는 본 방문증을 반드시 반납 후, 퇴교해주시기 바랍니다.",
]


def form1():
    doc = new_doc("[별지 제1호 서식]", "일반출입증 및 일반차량출입증")
    card_pair(
        doc,
        ["출입증 번호 20○○-○○", "", "일반 출입증", "", "사 진", "(3.5cm×4.5cm)", "", "홍 길 동", "", SEAL],
        ["소      속 : ____________", "직위/직급 : ____________", "성      명 : ____________", "유효기간 : ____________", "", "20○○. ○○. ○○.", "", SEAL],
        53.5, 86, ("앞면(5.35cm × 8.6cm)", "뒷면(5.35cm × 8.6cm)"), YEL,
        front_big=((2, 14), (4, 16), (7, 13)),
    )
    doc.add_paragraph("")
    card_stack(
        doc,
        ["차량 출입증 번호 20○○-○○", "차량 출입증(일반)", "○○가 ○○○○ / ~ 20○○.○○.○○.까지", SEAL],
        ["성        명 : ______________", "차 량 번 호 : ______________", "유 효 기 간 : ______________", "20○○. ○○. ○○.", SEAL],
        150, 70, YEL, ("앞면(15cm × 7cm)", "뒷면(15cm × 7cm)"),
        front_big=((1, 24), (2, 16)),
    )
    return doc


def form2():
    doc = new_doc("[별지 제2호 서식]", "일일방문증 및 일일차량출입증")
    card_pair(
        doc,
        ["방문증 번호 20○○-○○", "", "일일 방문증", "", "귀하의 교내", "출입을 허용합니다.", "", SEAL],
        ["방문객 준수사항"] + [f"{i}. {r}" for i, r in enumerate(RULES, 1)] + ["", SEAL],
        53.5, 86, ("앞면(5.35cm × 8.6cm)", "뒷면(5.35cm × 8.6cm)"), CYN,
        front_big=((2, 14),), back_big=((0, 11),),
    )
    doc.add_paragraph("")
    card_stack(
        doc,
        ["차량 방문증 번호 20○○-○○", "차량 출입증(일일)", "이 차량의 교내 출입을 허용합니다.", SEAL],
        ["방문객 준수사항"] + [f"{i}. {r}" for i, r in enumerate(CAR_RULES, 1)] + [SEAL],
        150, 50, CYN, ("앞면(15cm × 5cm)", "뒷면(15cm × 5cm)"),
        front_big=((1, 24), (2, 14)), back_big=((0, 11),),
    )
    return doc


def form3():
    doc = new_doc("[별지 제3호 서식]", "일반 출입증(차량 출입증 포함) 발급신청서")
    tb = doc.add_table(8, 7)
    tb.set_column_widths([9, 13, 22, 14, 18, 9, 15])
    tb.set_width(42000)
    cells = {
        (0, 0): "신청인\n정보", (0, 1): "성    명", (0, 3): "소    속",
        (1, 1): "직    위", (1, 3): "생년월일", (1, 5): "성별",
        (2, 1): "주    소",
        (3, 1): "연 락 처", (3, 2): "휴대폰 :                                  자택 :",
        (4, 1): "출입목적", (4, 3): "출입기간", (4, 4): "~",
        (5, 1): "발급구분", (5, 2): "□ 신규발급     □ 재발급 (사유 :                              )",
        (6, 0): "차량\n정보", (6, 1): "차량번호", (6, 3): "차    종",
    }
    for (r, c), v in cells.items():
        tb.set_cell_text(r, c, v, split_paragraphs=True)
    label_cells(tb, [(0, 0), (6, 0), (0, 1), (0, 3), (1, 1), (1, 3), (1, 5), (2, 1), (3, 1), (4, 1), (4, 3), (5, 1), (6, 1), (6, 3)], YEL)
    tb.set_cell_text(7, 0, "\n".join([
        "※ 첨부 : 1. 신분증(주민등록증, 운전면허증, 공무원증, 여권) 지참",
        "              2. 사진(3.5×4.5cm) 1매",
        "              3. 서약서[별지 제4호 서식]",
        "              4. 개인정보 수집 및 활용 동의서 1부",
        "",
        "위와 같이 일반출입증 발급을 신청합니다.",
        "",
        "년          월          일",
        "",
        "신    청    인                              (인)",
        "담당자  확인                              (인)",
        "",
        TO,
    ]), split_paragraphs=True)
    for args in [(0, 4, 0, 6), (2, 2, 2, 6), (3, 2, 3, 6), (4, 4, 4, 6), (5, 2, 5, 6), (6, 4, 6, 6), (0, 0, 5, 0), (7, 0, 7, 6)]:
        tb.merge_cells(*args)
    tb.set_row_heights([2400] * 7 + [22000])
    frame(tb)
    bottom = tb.cell(7, 0).paragraphs
    for i, p in enumerate(bottom):
        if i >= 5:
            p.alignment = "CENTER"
    bottom[5].format_range(0, para_len(bottom[5]), bold=True)
    bottom[-1].format_range(0, para_len(bottom[-1]), bold=True, size=16)
    return doc


def form4():
    doc = new_doc("[별지 제4호 서식]", "서      약      서")
    tb = doc.add_table(1, 1)
    tb.set_width(42000)
    tb.set_cell_text(0, 0, "\n".join([
        "",
        "본인은 학교 출입증을 발급 받음에 있어 다음사항을 준수할 것을 엄숙히 서약합니다.",
        "",
        "1. 본인은 학교 출입증을 학교 출입 이외의 목적으로 사용하지 않겠습니다.",
        "",
        "2. 본인은 학교 출입증이 분실·훼손되지 않도록 철저히 관리하고, 만약 분실 및 타용도 사용으로 인한 제반사고에 대해 모든 책임을 지도록 하겠습니다.",
        "",
        "3. 본인은 출입증 유효기간 경과 등 출입 사유가 해제되었을 시에는 출입증을 반납조치하고, 분실 시에는 즉시 신고하여 필요한 조치를 받을 수 있도록 하겠습니다.",
        "",
    ]), split_paragraphs=True)
    tb.set_cell_shading(0, 0, YEL)
    p = tb.cell(0, 0).paragraphs[1]
    p.format_range(0, para_len(p), bold=True)
    frame(tb)
    for line in ["", "", "○ 서약자", "    소          속 :                                    직  위 :",
                 "    생 년 월 일 :                                    성  명 :                        (인)", "", "", ""]:
        doc.add_paragraph(line)
    t = doc.add_paragraph("")
    t.add_run(TO, bold=True, size=18)
    t.alignment = "CENTER"
    return doc


def form5():
    doc = new_doc("[별지 제5호 서식]", "분실신고서")
    tb = doc.add_table(7, 4)
    tb.set_column_widths([16, 34, 16, 34])
    tb.set_width(42000)
    cells = {
        (0, 0): "성    명", (0, 2): "연 락 처",
        (1, 0): "소속기관", (1, 2): "직위 / 직급",
        (2, 0): "주    소",
        (3, 0): "출입증 종류", (3, 2): "출입증 번호",
        (4, 0): "분실일시", (4, 2): "분실장소",
        (5, 0): "분실경위",
    }
    for (r, c), v in cells.items():
        tb.set_cell_text(r, c, v)
    label_cells(tb, list(cells), GRY)
    tb.set_cell_text(6, 0, "\n".join([
        "",
        "  상기 본인은 기 교부받은 위 출입증을 분실하였기에 상기와 같이 신고하며, 이로 인하여 발생하는 제반 사고에 대해 본인이 책임질 것을 서약합니다.",
        "",
        "",
        "분실신고자 :                          (인)",
        "",
        "년          월          일",
        "",
        "",
        TO,
    ]), split_paragraphs=True)
    for args in [(2, 1, 2, 3), (5, 1, 5, 3), (6, 0, 6, 3)]:
        tb.merge_cells(*args)
    tb.set_row_heights([2000] * 5 + [5600, 24000])
    frame(tb)
    ps = tb.cell(6, 0).paragraphs
    for i, p in enumerate(ps):
        if i >= 4:
            p.alignment = "CENTER"
    ps[-1].format_range(0, para_len(ps[-1]), bold=True, size=18)
    return doc


def form6():
    doc = new_doc("[별지 제6호 서식]", "단체방문 신청서")
    n_people = 10
    rows = 8 + n_people + 1
    tb = doc.add_table(rows, 5)
    tb.set_column_widths([16, 14, 26, 16, 28])
    tb.set_width(42000)
    cells = {
        (0, 0): "신청기관", (0, 1): "명  칭", (0, 2): "예) 학부모단체명 등", (0, 3): "소재지",
        (1, 1): "대표자", (1, 3): "전  화",
        (2, 0): "방문일시", (2, 1): "      년      월      일 (     )      시      분   ~      시      분 까지",
        (3, 0): "방문목적",
        (4, 0): "방문인원", (4, 1): "총              명", (4, 3): "방문 차량", (4, 4): "총              대",
        (5, 0): "방문장소", (5, 1): "예) 체육관, 시청각실 등",
        (6, 0): "대표자", (6, 1): "성  명", (6, 3): "차량번호\n(차  종)",
        (7, 1): "생년월일", (7, 3): "휴대폰",
        (8, 0): "단체\n방문자",
    }
    for i in range(n_people):
        cells[(8 + i, 1)] = "성명"
        cells[(8 + i, 3)] = "휴대폰"
    for (r, c), v in cells.items():
        tb.set_cell_text(r, c, v, split_paragraphs=True)
    labels = [k for k, v in cells.items() if not v.startswith(("예)", "총", "  "))]
    label_cells(tb, labels, CYN)
    bottom = 8 + n_people
    tb.set_cell_text(bottom, 0, "\n".join([
        "※ 인원 초과 시 별첨 서류 작성",
        "위와 같이 ○○○○학교의 단체방문을 신청합니다.",
        "",
        "년          월          일",
        "",
        "신청기관의 장(또는 대표자)                          (인)",
        "",
        TO,
    ]), split_paragraphs=True)
    for args in [(0, 0, 1, 0), (2, 1, 2, 4), (3, 1, 3, 4), (4, 1, 4, 2), (5, 1, 5, 4), (6, 0, 7, 0), (8, 0, 8 + n_people - 1, 0), (bottom, 0, bottom, 4)]:
        tb.merge_cells(*args)
    tb.set_row_heights([1900] * 6 + [2200, 1900] + [1300] * n_people + [14000])
    frame(tb)
    ps = tb.cell(bottom, 0).paragraphs
    for i, p in enumerate(ps):
        if i >= 1:
            p.alignment = "CENTER"
    ps[0].format_range(0, para_len(ps[0]), size=8)
    ps[-1].format_range(0, para_len(ps[-1]), bold=True, size=18)
    return doc


def ledger(label, title, heads, n=13):
    """관리대장: heads = (열 이름 목록, 머리글 셀 합치기 목록, 머리글 칸)"""
    cols, merges, head_cells, widths, color = heads
    doc = new_doc(label, title, landscape=True)
    tb = doc.add_table(3 + n, len(cols))
    tb.set_column_widths(widths)
    tb.set_width(int(267 * MM))
    for (r, c), v in head_cells.items():
        tb.set_cell_text(r, c, v)
    for i in range(n):
        tb.set_cell_text(3 + i, 0, str(i + 1))
        for p in tb.cell(3 + i, 0).paragraphs:
            p.alignment = "CENTER"
    for args in merges:
        tb.merge_cells(*args)
    label_cells(tb, [k for k in head_cells], color)
    tb.set_row_heights([1100, 1100, 1100] + [2100] * n)
    tb.set_borders(border_width_mm=0.12)
    tb.set_borders(border_width_mm=0.4, inner=False)
    tb.set_borders("A3:%s3" % chr(ord("A") + len(cols) - 1), sides=["bottom"], border_width_mm=0.4)
    return doc


def form7():
    cols = ["연번", "이름", "소속/직위", "성별", "연락처", "차량번호", "출입목적", "비고", "발급일", "일반", "차량", "유효기간", "일반", "차량"]
    head = {(0, 0): "연번", (0, 1): "출입자 기재란", (0, 8): "확인란", (1, 8): "발급일", (1, 9): "출입증 번호", (1, 11): "유효기간", (1, 12): "출입증 반납",
            (2, 9): "일반", (2, 10): "차량", (2, 12): "일반", (2, 13): "차량"}
    for i, name in enumerate(cols[1:8], 1):
        head[(1, i)] = name
    merges = [(0, 0, 2, 0), (0, 1, 0, 7), (0, 8, 0, 13), (1, 8, 2, 8), (1, 9, 1, 10), (1, 11, 2, 11), (1, 12, 1, 13)] + [(1, i, 2, i) for i in range(1, 8)]
    widths = [5, 10, 10, 5, 12, 9, 12, 12, 8, 6, 6, 8, 6, 6]
    return ledger("[별지 제7호 서식]", "일반출입증 관리대장(서식)", (cols, merges, head, widths, YEL))


def form8():
    cols = ["연번", "방문일시", "이름", "소속/직위", "성별", "연락처", "차량번호", "방문목적", "일반", "차량", "일반", "차량", "비고"]
    head = {(0, 0): "연번", (0, 1): "방문객 기재란", (0, 8): "확인란", (0, 12): "비고", (1, 8): "방문증 번호", (1, 10): "방문증 반납",
            (2, 8): "일반", (2, 9): "차량", (2, 10): "일반", (2, 11): "차량"}
    for i, name in enumerate(cols[1:8], 1):
        head[(1, i)] = name
    merges = [(0, 0, 2, 0), (0, 1, 0, 7), (0, 8, 0, 11), (0, 12, 2, 12), (1, 8, 1, 9), (1, 10, 1, 11)] + [(1, i, 2, i) for i in range(1, 8)]
    widths = [5, 9, 10, 10, 5, 12, 9, 12, 7, 7, 7, 7, 9]
    return ledger("[별지 제8호 서식]", "일일방문증 관리대장", (cols, merges, head, widths, CYN))


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for n, make in enumerate([form1, form2, form3, form4, form5, form6, form7, form8], 1):
        doc = make()
        rep = doc.validate()
        doc.save(out / f"form-{n}.hwpx")
        print(n, "valid" if getattr(rep, "ok", rep) else f"INVALID {rep}")
