import { describe, it, expect, vi, beforeEach } from 'vitest';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { exportToExcel } from './excelExport';
import { Area, Assignment, Person, Position, Shift } from '../types/models';

vi.mock('file-saver', () => ({
  saveAs: vi.fn(),
}));

describe('exportToExcel', () => {
  const areas: Area[] = [
    {
      id: 'area_aud',
      name: 'Auditorium',
      capability: 'auditorium',
      style: { backgroundColor: '#1E40AF', color: '#FFFFFF' },
    },
    {
      id: 'area_ext',
      name: 'Exterior',
      capability: 'exterior',
      style: { backgroundColor: '#047857', color: '#FFFFFF' },
    },
  ];

  const shifts: Shift[] = [
    { id: 'am', label: 'Morning', minutes: 150 },
    { id: 'pm', label: 'Afternoon', minutes: 150 },
  ];

  const positions: Position[] = [
    { id: 'aud_1', name: 'Main Aisle', areaId: 'area_aud', type: 'auditorium', keyMan: true },
    { id: 'ext_1', name: 'North Gate', areaId: 'area_ext', type: 'rotational' },
    {
      id: 'ext_1_mirror',
      name: 'North Gate Mirror',
      areaId: 'area_ext',
      type: 'rotational',
      isMirror: true,
      mirrorOf: 'ext_1',
    },
  ];

  const personnel: Person[] = [
    { id: 1, name: 'Aaron Adams', caps: ['auditorium', 'keyman'], role: 'Elder' },
    { id: 2, name: 'Ben Baker', caps: ['exterior'], keyManId: 1, role: 'MS' },
    { id: 3, name: 'Carl Clark', caps: ['exterior'], keyManId: 1, role: 'Exemplary' },
  ];

  const assignments: Record<string, Assignment | null> = {
    aud_1: { id: 1, isAuto: false },
    ext_1_am: { id: 2, isAuto: true },
    ext_1_pm: { id: 3, isAuto: false },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates a valid 4-sheet Excel workbook and calls saveAs with an xlsx Blob', async () => {
    await exportToExcel({
      personnel,
      assignments,
      areas,
      positions,
      shifts,
    });

    const mockedSaveAs = vi.mocked(saveAs);
    expect(mockedSaveAs).toHaveBeenCalledTimes(1);

    const [blobArg, filenameArg] = mockedSaveAs.mock.calls[0];
    expect(blobArg).toBeInstanceOf(Blob);
    expect((blobArg as Blob).type).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(filenameArg).toMatch(/^Attendant_Schedule_\d{4}-\d{2}-\d{2}\.xlsx$/);

    // Parse the generated Blob back with ExcelJS to verify sheet structure and contents
    const arrayBuffer = await (blobArg as Blob).arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);

    const sheetNames = workbook.worksheets.map((ws) => ws.name);
    expect(sheetNames).toEqual([
      'Full Schedule',
      'Assignments by Position',
      'Assignments by Volunteer',
      'Key Man Reports',
    ]);

    // 1. Full Schedule sheet
    const fullSchedule = workbook.getWorksheet('Full Schedule')!;
    const fullScheduleRows: unknown[][] = [];
    fullSchedule.eachRow((row) => {
      fullScheduleRows.push(row.values as unknown[]);
    });
    // Header + AUDITORIUM + Main Aisle + EXTERIOR + North Gate (mirror excluded)
    expect(fullScheduleRows.length).toBe(5);
    expect(fullScheduleRows[0].slice(1)).toEqual(['Position', 'Morning', 'Afternoon']);
    expect(fullScheduleRows[1][1]).toBe('AUDITORIUM');
    expect(fullScheduleRows[2][1]).toBe('Main Aisle');
    expect(fullScheduleRows[2][2]).toBe('Aaron Adams');
    expect(fullScheduleRows[3][1]).toBe('EXTERIOR');
    expect(fullScheduleRows[4].slice(1)).toEqual(['North Gate', 'Ben Baker', 'Carl Clark']);

    // 2. Assignments by Position sheet (mirror excluded)
    const byPos = workbook.getWorksheet('Assignments by Position')!;
    const byPosRows: unknown[][] = [];
    byPos.eachRow((row) => byPosRows.push(row.values as unknown[]));
    expect(byPosRows.length).toBe(3);
    expect(byPosRows[1].slice(1)).toEqual(['Main Aisle', 'Aaron Adams', 'Aaron Adams']);
    expect(byPosRows[2].slice(1)).toEqual(['North Gate', 'Ben Baker', 'Carl Clark']);

    // 3. Assignments by Volunteer sheet (sorted alphabetically)
    const byVol = workbook.getWorksheet('Assignments by Volunteer')!;
    const byVolRows: unknown[][] = [];
    byVol.eachRow((row) => byVolRows.push(row.values as unknown[]));
    expect(byVolRows.length).toBe(4);
    expect(byVolRows[1].slice(1)).toEqual(['Aaron Adams', 'Main Aisle', 'Main Aisle']);
    expect(byVolRows[2].slice(1)).toEqual(['Ben Baker', 'North Gate (Morning)', '']);
    expect(byVolRows[3].slice(1)).toEqual(['Carl Clark', '', 'North Gate (Afternoon)']);

    // 4. Key Man Reports sheet
    const kmSheet = workbook.getWorksheet('Key Man Reports')!;
    const kmText: string[] = [];
    kmSheet.eachRow((row) => {
      const vals = (row.values as unknown[]).slice(1).filter(Boolean).map(String);
      if (vals.length > 0) kmText.push(vals.join(' | '));
    });
    expect(kmText.some((line) => line.includes('AARON ADAMS - KEY MAN REPORT'))).toBe(true);
    expect(kmText.some((line) => line.includes('Aaron Adams (YOU)'))).toBe(true);
    expect(kmText.some((line) => line.includes('Ben Baker'))).toBe(true);
    expect(kmText.some((line) => line.includes('AREAS OF OVERSIGHT'))).toBe(true);
  });
});
