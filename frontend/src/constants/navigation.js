import {
  LayoutDashboard, PackagePlus, Truck, History, Leaf, Bell, User, Inbox, CheckCircle2,
  CalendarClock, CheckCheck, Boxes, BarChart3, PackageOpen, PackageCheck, Scale, Recycle,
  Building2, Coins, ArrowLeftRight, ShieldCheck, Award, Users, Factory, ClipboardList,
  BadgeCheck, LineChart, ScrollText, Settings, FileText,
} from 'lucide-react';

// Public navigation bar links
export const PUBLIC_NAV = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'E-Waste Collection', to: '/collection' },
  { label: 'EPR Credits', to: '/epr-credits' },
  { label: 'Contact', to: '/contact' },
];

// Sidebar items per role. "key" becomes the URL segment: /<role>/<key>
// The final "Logout" item is added by the Sidebar component itself.
export const DASHBOARD_NAV = {
  citizen: [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'request-pickup', label: 'Request Pickup', icon: PackagePlus },
    { key: 'my-pickups', label: 'My Pickups', icon: Truck },
    { key: 'history', label: 'Recycling History', icon: History },
    { key: 'epr-credits', label: 'EPR Credits', icon: Leaf },
    { key: 'notifications', label: 'Notifications', icon: Bell },
    { key: 'profile', label: 'Profile', icon: User },
  ],
  center: [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'new-requests', label: 'New Requests', icon: Inbox },
    { key: 'accepted', label: 'Accepted Requests', icon: CheckCircle2 },
    { key: 'scheduled', label: 'Scheduled Pickups', icon: CalendarClock },
    { key: 'completed', label: 'Completed Pickups', icon: CheckCheck },
    { key: 'inventory', label: 'Inventory', icon: Boxes },
    { key: 'reports', label: 'Reports', icon: BarChart3 },
    { key: 'profile', label: 'Profile', icon: User },
  ],
  recycler: [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'incoming', label: 'Incoming Waste', icon: PackageOpen },
    { key: 'received', label: 'Received Materials', icon: PackageCheck },
    { key: 'weight-verification', label: 'Weight Verification', icon: Scale },
    { key: 'records', label: 'Recycling Records', icon: Recycle },
    { key: 'epr-credits', label: 'EPR Credits', icon: Leaf },
    { key: 'reports', label: 'Reports', icon: BarChart3 },
    { key: 'profile', label: 'Profile', icon: User },
  ],
  organization: [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'request-pickup', label: 'Request Pickup', icon: PackagePlus },
    { key: 'pickups', label: 'My Pickups', icon: Truck },
    { key: 'contributions', label: 'E-Waste Contributions', icon: Building2 },
    { key: 'records', label: 'Recycling Records', icon: Recycle },
    { key: 'epr-credits', label: 'EPR Credits', icon: Coins },
    { key: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
    { key: 'compliance', label: 'Compliance Reports', icon: ShieldCheck },
    { key: 'certificates', label: 'Certificates', icon: Award },
    { key: 'profile', label: 'Profile', icon: User },
  ],
  admin: [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'users', label: 'Users Management', icon: Users },
    { key: 'centers', label: 'Collection Centers', icon: Boxes },
    { key: 'recyclers', label: 'Recyclers', icon: Factory },
    { key: 'organizations', label: 'Organizations', icon: Building2 },
    { key: 'pickups', label: 'Pickup Requests', icon: ClipboardList },
    { key: 'records', label: 'Recycling Records', icon: Recycle },
    { key: 'epr', label: 'EPR Credit Management', icon: Coins },
    { key: 'approvals', label: 'Verification & Approvals', icon: BadgeCheck },
    { key: 'reports', label: 'Reports & Analytics', icon: LineChart },
    { key: 'audit-logs', label: 'Audit Logs', icon: ScrollText },
    { key: 'settings', label: 'Settings', icon: Settings },
  ],
};

export const FILE_ICON = FileText;
