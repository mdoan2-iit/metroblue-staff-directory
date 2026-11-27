// FICTIONAL sample data (A2, D3). Only P1-P8 plus technical keys: id (opaque directory key),
// managerId and active (used for filtering/linking, never sent as-is). No real staff data belongs here.
export const SAMPLE_STAFF = [
  { id: 'stf-001', name: 'Jordan Lee', title: 'Senior Network Engineer', department: 'Infrastructure', team: 'Field Operations', office: 'Chicago Office', email: 'jordan.lee@metroblue.example', phone: '+1 312 555 0101', managerId: 'stf-004', active: true },
  { id: 'stf-002', name: 'Jordan Pham', title: 'HR Advisor', department: 'People', team: 'Employee Relations', office: 'New York Office', email: 'jordan.pham@metroblue.example', phone: '+1 212 555 0102', managerId: null, active: true },
  { id: 'stf-003', name: 'Hiếu Đỗ', title: 'IT Analyst', department: 'Finance', team: 'Reporting', office: 'Chicago Office', email: 'hieu.do@metroblue.example', phone: 'x4103', managerId: 'stf-002', active: true },
  { id: 'stf-004', name: 'Sam Taylor-Smith', title: 'Network Engineer', department: 'Infrastructure', team: 'Core Network', office: 'Denver Office', email: 'sam.taylor-smith@metroblue.example', phone: '+1 303 555 0104', managerId: 'stf-006', active: true },
  { id: 'stf-005', name: "Aoife O'Brien", title: 'Product Manager', department: 'Digital', team: 'Customer Apps', office: 'Denver Office', email: 'aoife.obrien@metroblue.example', phone: '+1 303 555 0105', managerId: 'stf-001', active: true },
  // Left MetroBlue: inactive, so never searchable, linkable or shown as a manager (A3, D4).
  { id: 'stf-006', name: 'Riley Quinn', title: 'Engineer', department: 'Infrastructure', team: 'Core Network', office: 'Chicago Office', email: 'riley.quinn@metroblue.example', phone: '+1 312 555 0106', managerId: null, active: false },
];
