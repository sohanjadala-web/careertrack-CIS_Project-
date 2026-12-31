-- =====================================================================
-- CareerTrack — Sample Seed Data for Amazon RDS MySQL Development
-- Run AFTER 001_initial_schema.sql
-- Note: Passwords are NOT hardcoded here. In AWS mode, provision users
-- via Amazon Cognito and populate users.cognito_sub accordingly.
-- =====================================================================

INSERT IGNORE INTO internship_policies (
  id, min_cgpa_default, max_active_backlogs, min_duration_weeks,
  max_applications, require_noc, mandatory_reports, academic_year
) VALUES (
  'policy-default', 6.50, 1, 8, 5, TRUE, 4, '2026-2027'
);

INSERT IGNORE INTO companies (
  id, name, industry, website, hq_location, contact_name, contact_email, contact_phone, description, tier, is_verified
) VALUES
  ('comp-aws', 'CloudScale Systems', 'Cloud Infrastructure', 'https://cloudscale.example.com', 'Hyderabad, IN', 'Vikram Rao', 'campus@cloudscale.example.com', '+91-40-5550101', 'Enterprise cloud engineering, Kubernetes orchestration, and serverless platform solutions.', 'tier-1', TRUE),
  ('comp-fin', 'Apex FinTech Labs', 'Financial Technology', 'https://apexfintech.example.com', 'Bengaluru, IN', 'Meera Nair', 'university@apexfintech.example.com', '+91-80-5550202', 'High-throughput digital payments, risk analytics, and modern banking infrastructure.', 'tier-1', TRUE),
  ('comp-ai', 'DataFlow Analytics', 'AI & Data Science', 'https://dataflow.example.com', 'Pune, IN', 'Rohan Kulkarni', 'talent@dataflow.example.com', '+91-20-5550303', 'Applied machine learning, enterprise BI pipelines, and real-time streaming analytics.', 'tier-1', TRUE),
  ('comp-sec', 'Sentinel CyberWorks', 'Cybersecurity', 'https://sentinelcyber.example.com', 'Chennai, IN', 'Kavya Subramanian', 'interns@sentinelcyber.example.com', '+91-44-5550404', 'Application security, cloud posture management, and automated threat detection.', 'tier-2', TRUE),
  ('comp-iot', 'AeroGrid Robotics', 'Embedded & IoT', 'https://aerogrid.example.com', 'Hyderabad, IN', 'Arjun Menon', 'hr@aerogrid.example.com', '+91-40-5550505', 'Autonomous warehouse robotics, edge telemetry, and industrial IoT controllers.', 'research', TRUE);

INSERT IGNORE INTO users (
  id, cognito_sub, email, password_hash, full_name, role, department, phone, avatar_initials, is_active
) VALUES
  ('usr-admin-1', NULL, 'admin@careertrack.edu', NULL, 'Dr. Ananya Sharma', 'admin', 'Training & Placement', '+91-98480-11001', 'AS', TRUE),
  ('usr-fac-1', NULL, 'priya.nair@careertrack.edu', NULL, 'Prof. Priya Nair', 'faculty', 'Computer Science', '+91-98480-22001', 'PN', TRUE),
  ('usr-fac-2', NULL, 'rajesh.verma@careertrack.edu', NULL, 'Dr. Rajesh Verma', 'faculty', 'Electronics & Comm.', '+91-98480-22002', 'RV', TRUE),
  ('usr-stu-1', NULL, 'aarav.patel@student.careertrack.edu', NULL, 'Aarav Patel', 'student', 'Computer Science', '+91-98480-33001', 'AP', TRUE),
  ('usr-stu-2', NULL, 'diya.reddy@student.careertrack.edu', NULL, 'Diya Reddy', 'student', 'Computer Science', '+91-98480-33002', 'DR', TRUE),
  ('usr-stu-3', NULL, 'kabir.sharma@student.careertrack.edu', NULL, 'Kabir Sharma', 'student', 'Electronics & Comm.', '+91-98480-33003', 'KS', TRUE),
  ('usr-stu-4', NULL, 'sneha.iyer@student.careertrack.edu', NULL, 'Sneha Iyer', 'student', 'Data Science', '+91-98480-33004', 'SI', TRUE);

INSERT IGNORE INTO student_profiles (
  user_id, roll_number, year_of_study, semester, cgpa, active_backlogs, skills_json, bio, graduation_year
) VALUES
  ('usr-stu-1', '23CSE041', 4, 7, 8.85, 0, JSON_ARRAY('React', 'TypeScript', 'Node.js', 'AWS Lambda', 'MySQL'), 'Final-year CSE student passionate about cloud-native web architecture and distributed systems.', 2027),
  ('usr-stu-2', '23CSE087', 3, 6, 8.42, 0, JSON_ARRAY('Python', 'Machine Learning', 'SQL', 'FastAPI', 'Docker'), 'Building applied ML pipelines and reproducible data workflows.', 2028),
  ('usr-stu-3', '23ECE019', 4, 7, 7.95, 0, JSON_ARRAY('C++', 'Embedded Linux', 'MQTT', 'AWS IoT', 'PCB Design'), 'Focused on edge telemetry and industrial robotics automation.', 2027),
  ('usr-stu-4', '23DS052', 3, 6, 9.12, 0, JSON_ARRAY('Python', 'PyTorch', 'Power BI', 'PostgreSQL', 'Spark'), 'Data science undergrad exploring healthcare and financial analytics.', 2028);

INSERT IGNORE INTO faculty_profiles (user_id, employee_id, designation, specialization, office_room, max_students) VALUES
  ('usr-fac-1', 'FAC-CSE-104', 'Associate Professor & Coordinator', 'Cloud Computing & Software Engineering', 'Block C - 312', 30),
  ('usr-fac-2', 'FAC-ECE-208', 'Professor & Industrial Liaison', 'Embedded Systems & IoT', 'Block E - 204', 25);

INSERT IGNORE INTO faculty_assignments (id, faculty_id, student_id, assigned_by, is_active) VALUES
  ('fa-1', 'usr-fac-1', 'usr-stu-1', 'usr-admin-1', TRUE),
  ('fa-2', 'usr-fac-1', 'usr-stu-2', 'usr-admin-1', TRUE),
  ('fa-3', 'usr-fac-2', 'usr-stu-3', 'usr-admin-1', TRUE),
  ('fa-4', 'usr-fac-1', 'usr-stu-4', 'usr-admin-1', TRUE);

INSERT IGNORE INTO internships (
  id, company_id, title, category, description, required_skills_json, eligibility_text,
  min_cgpa, allowed_depts_json, min_year, max_backlogs, location, work_mode,
  duration_weeks, duration_label, stipend_monthly, positions, deadline, contact_email, status, created_by
) VALUES
  ('int-1', 'comp-aws', 'Cloud Infrastructure Intern', 'Cloud & DevOps', 'Design serverless APIs on AWS Lambda, automate RDS backups, and build CloudWatch dashboards.', JSON_ARRAY('AWS Lambda', 'TypeScript', 'Node.js', 'MySQL', 'Docker'), 'Min CGPA 7.5, CSE/IT/Data Science, Year 3 or 4, 0 active backlogs.', 7.50, JSON_ARRAY('Computer Science', 'Information Tech', 'Data Science'), 3, 0, 'Hyderabad, IN', 'hybrid', 24, '6 Months', 35000, 6, '2027-02-28', 'campus@cloudscale.example.com', 'published', 'usr-admin-1'),
  ('int-2', 'comp-ai', 'Data Science & ML Intern', 'AI & Data Science', 'Develop forecasting models, feature stores, and executive dashboards for enterprise clients.', JSON_ARRAY('Python', 'Machine Learning', 'SQL', 'PyTorch'), 'Min CGPA 8.0, CSE/Data Science/ECE, strong Python fundamentals.', 8.00, JSON_ARRAY('Computer Science', 'Data Science', 'Electronics & Comm.'), 3, 0, 'Remote', 'remote', 16, '4 Months', 28000, 4, '2027-02-15', 'talent@dataflow.example.com', 'published', 'usr-admin-1'),
  ('int-3', 'comp-fin', 'Full Stack Engineering Intern', 'Software Engineering', 'Build accessible payment operations consoles using React, TypeScript, and REST APIs.', JSON_ARRAY('React', 'TypeScript', 'Node.js', 'PostgreSQL'), 'Min CGPA 7.0, Year 3/4 students from CSE or IT.', 7.00, JSON_ARRAY('Computer Science', 'Information Tech'), 3, 1, 'Bengaluru, IN', 'hybrid', 24, '6 Months', 40000, 8, '2027-03-10', 'university@apexfintech.example.com', 'published', 'usr-admin-1'),
  ('int-4', 'comp-sec', 'Cloud Security Analyst Intern', 'Cybersecurity', 'Audit IAM least-privilege policies, run SAST pipelines, and harden S3 storage configurations.', JSON_ARRAY('IAM', 'Python', 'Linux', 'OWASP'), 'Min CGPA 7.2, CSE/IT/ECE, Year 3 or 4.', 7.20, JSON_ARRAY('Computer Science', 'Information Tech', 'Electronics & Comm.'), 3, 0, 'Chennai, IN', 'onsite', 12, '3 Months', 25000, 3, '2027-03-20', 'interns@sentinelcyber.example.com', 'published', 'usr-admin-1'),
  ('int-5', 'comp-iot', 'Embedded IoT Systems Intern', 'Embedded & IoT', 'Prototype MQTT edge telemetry firmware and connect robotic sensor streams to AWS IoT Core.', JSON_ARRAY('C++', 'Embedded Linux', 'MQTT', 'AWS IoT'), 'Min CGPA 7.0, ECE/EEE/Mechanical, hands-on hardware exposure.', 7.00, JSON_ARRAY('Electronics & Comm.', 'Electrical Eng.', 'Mechanical Eng.'), 3, 1, 'Hyderabad, IN', 'onsite', 16, '4 Months', 22000, 5, '2027-03-05', 'hr@aerogrid.example.com', 'published', 'usr-admin-1');
