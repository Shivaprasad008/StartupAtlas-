-- Initial Indian Startup Ecosystem Industries Seed

INSERT INTO industries (id, name, slug, description) VALUES
('ind_aiml', 'Artificial Intelligence & ML', 'ai-ml', 'Frontier AI research, LLMs, computer vision, and machine learning infrastructure'),
('ind_saas', 'SaaS & Enterprise Software', 'saas', 'B2B cloud platforms, enterprise workflows, and developer productivity tools'),
('ind_fintech', 'Fintech & Wealthtech', 'fintech', 'Payment gateways, digital lending, neo-banking, and algorithmic wealth management'),
('ind_healthtech', 'Healthtech & Medtech', 'healthtech', 'Telemedicine, diagnostics, health insurance, and hospital administration software'),
('ind_edtech', 'Edtech & Upskilling', 'edtech', 'K-12 learning, cohort-based courses, and technical vocational training'),
('ind_agritech', 'Agritech', 'agritech', 'Farm-to-fork supply chains, precision farming, and agri-fintech lending'),
('ind_ecommerce', 'Ecommerce & Quick Commerce', 'ecommerce', 'D2C brands, hyperlocal rapid deliveries, and marketplace infrastructure'),
('ind_mobility', 'Mobility & Electric Vehicles', 'mobility', 'Smart electric 2W/4W vehicles, battery swapping, and connected fleet telemetry'),
('ind_spacetech', 'Space Technology & Deep Tech', 'space-tech', 'Small satellite launch vehicles, orbital payloads, and space exploration robotics'),
('ind_cybersecurity', 'Cybersecurity & Cloud Resilience', 'cybersecurity', 'Enterprise data resilience, zero-trust architectures, and identity access management'),
('ind_hrtech', 'HR Technology & Payroll', 'hrtech', 'People operations, recruitment automation, and compliance payroll engines'),
('ind_robotics', 'Robotics & Automation', 'robotics', 'Autonomous mobile robots, warehouse automation, and industrial IoT')
ON CONFLICT (slug) DO NOTHING;
