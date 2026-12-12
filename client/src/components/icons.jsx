// GENERATED from the GetRemindMe icon set (24px grid, round line + soft tone). Do not hand-edit.
import React from "react";

const PATHS = {
  AlertCircle: "<circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7.5v5.2M12 16.3h.01\"/>",
  AlertTriangle: "<path d=\"M12 4 21 19.5H3Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M12 4 21 19.5H3Z\"/><path d=\"M12 9.8v4.2M12 17h.01\"/>",
  AlignLeft: "<path d=\"M4 6.5h16M4 11h10M4 15.5h16M4 20h10\"/>",
  AlarmClock: "<circle cx=\"12\" cy=\"13\" r=\"7.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"13\" r=\"7.5\"/><path d=\"M12 9.5V13l2.5 1.5M4 6.5 7 4M20 6.5 17 4\"/>",
  ArrowLeft: "<path d=\"M20 12H5M11 5.5 4.5 12l6.5 6.5\"/>",
  ArrowRight: "<path d=\"M4 12h15M13 5.5l6.5 6.5-6.5 6.5\"/>",
  ArrowUpRight: "<path d=\"M6.5 17.5 17.5 6.5M8.5 6.5h9v9\"/>",
  ArrowUp: "<path d=\"M12 20V5M5.5 11 12 4.5l6.5 6.5\"/>",
  ArrowUpDown: "<path d=\"M8 20V5M3.5 9.5 8 5l4.5 4.5M16 4v15M11.5 14.5 16 19l4.5-4.5\"/>",
  Bell: "<path d=\"M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15Z\"/><path d=\"M10 21h4\"/>",
  BellFill: "<path d=\"M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15Z\" fill=\"currentColor\"/><path d=\"M10 21h4\"/>",
  BellOff: "<path d=\"M6.5 8.2A6 6 0 0 0 6 11v5.5l-1.5 2H15M18 14V11a6 6 0 0 0-8.8-5.3M10 21h4M4 4l16 16\"/>",
  BellRing: "<path d=\"M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15Z\"/><path d=\"M10 21h4M2.5 9.5a9 9 0 0 1 2.2-4.8M21.5 9.5a9 9 0 0 0-2.2-4.8\"/>",
  Briefcase: "<rect x=\"3\" y=\"7.5\" width=\"18\" height=\"12.5\" rx=\"2.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"3\" y=\"7.5\" width=\"18\" height=\"12.5\" rx=\"2.5\"/><path d=\"M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5M3 13h18\"/>",
  Bug: "<rect x=\"8\" y=\"8\" width=\"8\" height=\"11\" rx=\"4\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"8\" y=\"8\" width=\"8\" height=\"11\" rx=\"4\"/><path d=\"M9.5 7a2.5 2.5 0 0 1 5 0M8 12H4M16 12h4M8.5 16.5 5 18.5M15.5 16.5 19 18.5M8.5 9.5 5.5 7.5M15.5 9.5 18.5 7.5M12 8v11\"/>",
  Calendar: "<rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"3\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"3\"/><path d=\"M3.5 10h17M8 3v4M16 3v4\"/>",
  CalendarClock: "<path d=\"M20.5 11V8.5a3 3 0 0 0-3-3h-11a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3H11\"/><path d=\"M3.5 10h17M8 3v4M16 3v4\"/><circle cx=\"17\" cy=\"17\" r=\"4.2\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"17\" cy=\"17\" r=\"4.2\"/><path d=\"M17 15v2l1.3.8\"/>",
  CalendarDays: "<rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"3\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"3\"/><path d=\"M3.5 10h17M8 3v4M16 3v4\"/><path d=\"M8 14h.01M12 14h.01M16 14h.01M8 17.2h.01M12 17.2h.01\"/>",
  Camera: "<path d=\"M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z\"/><circle cx=\"12\" cy=\"12.5\" r=\"3.2\"/>",
  Check: "<path d=\"M4.5 12.5 9.5 17.5 19.5 7\"/>",
  CheckCircle: "<circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m8 12.3 2.8 2.8 5.5-5.6\"/>",
  CheckCircleFill: "<mask id=\"gm-cf\"><rect width=\"24\" height=\"24\" fill=\"#fff\"/><path d=\"m7.8 12.4 2.9 2.9 5.6-6\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></mask><circle cx=\"12\" cy=\"12\" r=\"10\" fill=\"currentColor\" stroke=\"none\" mask=\"url(#gm-cf)\"/>",
  ChevronDown: "<path d=\"m6 9.5 6 6 6-6\"/>",
  ChevronLeft: "<path d=\"m14.5 6-6 6 6 6\"/>",
  ChevronRight: "<path d=\"m9.5 6 6 6-6 6\"/>",
  Circle: "<circle cx=\"12\" cy=\"12\" r=\"8.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"8.5\"/>",
  CircleUser: "<circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/><path d=\"M6.2 18.2a6.5 6.5 0 0 1 11.6 0\"/>",
  Clipboard: "<rect x=\"5\" y=\"4.5\" width=\"14\" height=\"16.5\" rx=\"2.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"5\" y=\"4.5\" width=\"14\" height=\"16.5\" rx=\"2.5\"/><rect x=\"9\" y=\"2.8\" width=\"6\" height=\"3.4\" rx=\"1\"/><path d=\"m9 13.5 2 2 4-4\"/>",
  ClipboardList: "<rect x=\"5\" y=\"4.5\" width=\"14\" height=\"16.5\" rx=\"2.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"5\" y=\"4.5\" width=\"14\" height=\"16.5\" rx=\"2.5\"/><rect x=\"9\" y=\"2.8\" width=\"6\" height=\"3.4\" rx=\"1\"/><path d=\"M9 11h6M9 15h4\"/>",
  Clock: "<circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5.2l3.3 2\"/>",
  Cloud: "<path d=\"M7.5 18.5a4.5 4.5 0 0 1-.7-8.9A6 6 0 0 1 18.2 10.5a4 4 0 0 1-.7 8Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M7.5 18.5a4.5 4.5 0 0 1-.7-8.9A6 6 0 0 1 18.2 10.5a4 4 0 0 1-.7 8Z\"/>",
  CloudCheck: "<path d=\"M7.5 18.5a4.5 4.5 0 0 1-.7-8.9A6 6 0 0 1 18.2 10.5a4 4 0 0 1-.7 8Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M7.5 18.5a4.5 4.5 0 0 1-.7-8.9A6 6 0 0 1 18.2 10.5a4 4 0 0 1-.7 8Z\"/><path d=\"m9 13.5 2.2 2.2 4.3-4.2\"/>",
  CloudOff: "<path d=\"M8 18.5h9.5a4 4 0 0 0 1.4-7.7A6 6 0 0 0 7.6 9.4M5 10.7A4.3 4.3 0 0 0 8 18.5M4 4l16 16\"/>",
  Code: "<path d=\"m8.5 7-5 5 5 5M15.5 7l5 5-5 5\"/>",
  Coffee: "<path d=\"M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5Z\"/><path d=\"M16 10h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5v2M12 3.5v2\"/>",
  Compass: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m15.8 8.2-2 5.6-5.6 2 2-5.6Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"m15.8 8.2-2 5.6-5.6 2 2-5.6Z\"/>",
  Download: "<path d=\"M12 4v11M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15\"/>",
  Edit: "<path d=\"M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z\"/><path d=\"m13.5 6.5 4 4\"/>",
  ExternalLink: "<path d=\"M13 4.5h6.5V11M19.5 4.5 11 13M17.5 14v3.5a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2H10\"/>",
  Eye: "<path d=\"M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"2.8\"/>",
  EyeOff: "<path d=\"M9.9 6a9 9 0 0 1 2.1-.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.4M6.3 7.7A15.6 15.6 0 0 0 2.5 12S6 18.5 12 18.5a8.7 8.7 0 0 0 4-1M9.9 9.9a3 3 0 0 0 4.2 4.2M3.5 3.5l17 17\"/>",
  FileText: "<path d=\"M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8Z\"/><path d=\"M14 3.5V8h4.5M9 13h6M9 16.5h6\"/>",
  Flame: "<path d=\"M12 3c.5 3.2 5.5 5.6 5.5 10.2a5.5 5.5 0 0 1-11 0c0-2 .9-3.4 2-4.4.2 1.5.9 2.3 1.8 2.6C10.2 8.6 10.5 5.6 12 3Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M12 3c.5 3.2 5.5 5.6 5.5 10.2a5.5 5.5 0 0 1-11 0c0-2 .9-3.4 2-4.4.2 1.5.9 2.3 1.8 2.6C10.2 8.6 10.5 5.6 12 3Z\"/>",
  Gift: "<rect x=\"3.5\" y=\"9\" width=\"17\" height=\"11.5\" rx=\"2\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"3.5\" y=\"9\" width=\"17\" height=\"11.5\" rx=\"2\"/><path d=\"M2.5 9h19M12 9v11.5M12 9c-2-.2-4.5-.8-4.5-3a2 2 0 0 1 3.7-1C11.7 5.8 12 9 12 9ZM12 9c2-.2 4.5-.8 4.5-3a2 2 0 0 0-3.7-1C12.3 5.8 12 9 12 9Z\"/>",
  Globe: "<circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3Z\"/>",
  HelpCircle: "<circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9.5 9.5a2.6 2.6 0 0 1 5 .8c0 1.7-2.5 2-2.5 3.7M12 17.2h.01\"/>",
  Heart: "<path d=\"M12 20.5S3.5 15.3 3.5 9.2A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.6c0 6.1-8.5 11.3-8.5 11.3Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M12 20.5S3.5 15.3 3.5 9.2A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.6c0 6.1-8.5 11.3-8.5 11.3Z\"/>",
  Home: "<path d=\"M4 11 12 4l8 7v8a1.5 1.5 0 0 1-1.5 1.5H15V15H9v5.5H5.5A1.5 1.5 0 0 1 4 19Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M4 11 12 4l8 7v8a1.5 1.5 0 0 1-1.5 1.5H15V15H9v5.5H5.5A1.5 1.5 0 0 1 4 19Z\"/>",
  Hourglass: "<path d=\"M6.5 3.5h11M6.5 20.5h11M7.5 3.5c0 4 4.5 5 4.5 8.5s-4.5 4.5-4.5 8.5M16.5 3.5c0 4-4.5 5-4.5 8.5s4.5 4.5 4.5 8.5\"/>",
  Image: "<rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"3\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"3\"/><circle cx=\"9\" cy=\"10\" r=\"1.6\"/><path d=\"m4 17 5-4.5 3.5 3 3-2.5 5 4.5\"/>",
  Info: "<circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 11v5.5M12 7.7h.01\"/>",
  KeyRound: "<circle cx=\"8.5\" cy=\"14.5\" r=\"4.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"8.5\" cy=\"14.5\" r=\"4.5\"/><path d=\"m12 11 8-8M16.5 6.5 19 9M14 9l2 2\"/>",
  Keyboard: "<rect x=\"2.5\" y=\"6\" width=\"19\" height=\"12\" rx=\"2.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"2.5\" y=\"6\" width=\"19\" height=\"12\" rx=\"2.5\"/><path d=\"M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7 14.5h10\"/>",
  Layers: "<path d=\"m12 3.5 9 5-9 5-9-5Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"m12 3.5 9 5-9 5-9-5Z\"/><path d=\"m3 12.8 9 5 9-5\"/>",
  LayoutDashboard: "<rect x=\"3.5\" y=\"3.5\" width=\"7.5\" height=\"9\" rx=\"2\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"3.5\" y=\"3.5\" width=\"7.5\" height=\"9\" rx=\"2\"/><rect x=\"13\" y=\"3.5\" width=\"7.5\" height=\"5\" rx=\"2\"/><rect x=\"13\" y=\"11\" width=\"7.5\" height=\"9.5\" rx=\"2\"/><rect x=\"3.5\" y=\"15\" width=\"7.5\" height=\"5.5\" rx=\"2\"/>",
  LayoutGrid: "<rect x=\"3.5\" y=\"3.5\" width=\"7\" height=\"7\" rx=\"2\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"3.5\" y=\"3.5\" width=\"7\" height=\"7\" rx=\"2\"/><rect x=\"13.5\" y=\"3.5\" width=\"7\" height=\"7\" rx=\"2\"/><rect x=\"3.5\" y=\"13.5\" width=\"7\" height=\"7\" rx=\"2\"/><rect x=\"13.5\" y=\"13.5\" width=\"7\" height=\"7\" rx=\"2\"/>",
  List: "<path d=\"M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01\"/>",
  ListChecks: "<path d=\"m3.5 6.5 1.5 1.5 2.5-3M3.5 16.5 5 18l2.5-3M11 7h9.5M11 17h9.5M11 12h9.5\"/>",
  ListTodo: "<rect x=\"3.5\" y=\"4.5\" width=\"5\" height=\"5\" rx=\"1.3\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"3.5\" y=\"4.5\" width=\"5\" height=\"5\" rx=\"1.3\"/><path d=\"m4.8 17.2 1.2 1.2 2-2.4M12 7h8.5M12 17.5h8.5\"/>",
  Loader2: "<path d=\"M12 3.5a8.5 8.5 0 1 0 8.5 8.5\"/>",
  Lock: "<rect x=\"4.5\" y=\"10.5\" width=\"15\" height=\"10\" rx=\"2.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"4.5\" y=\"10.5\" width=\"15\" height=\"10\" rx=\"2.5\"/><path d=\"M8 10.5V8a4 4 0 0 1 8 0v2.5M12 15v2\"/>",
  LogIn: "<path d=\"M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14M10.5 8l4 4-4 4M14.5 12H4\"/>",
  LogOut: "<path d=\"M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10M15.5 8l4 4-4 4M19.5 12H9.5\"/>",
  Mail: "<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"3\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"3\"/><path d=\"m3.8 7.5 8.2 6 8.2-6\"/>",
  MailCheck: "<path d=\"M21 11V8a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h6\"/><path d=\"m3.8 7.5 8.2 6 8.2-6M16 17.5l2 2 3.5-4\"/>",
  Megaphone: "<path d=\"M4 10v4a1.5 1.5 0 0 0 1.5 1.5H8L17.5 20V4L8 8.5H5.5A1.5 1.5 0 0 0 4 10Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M4 10v4a1.5 1.5 0 0 0 1.5 1.5H8L17.5 20V4L8 8.5H5.5A1.5 1.5 0 0 0 4 10Z\"/><path d=\"M20.5 9.5v5M8 15.5l1 4.5h2.5L10.7 16\"/>",
  Menu: "<path d=\"M4 7h16M4 12h16M4 17h10\"/>",
  MessageCircle: "<path d=\"M20.5 12a8.5 8.5 0 0 1-12.4 7.5L3.5 20.5l1.2-4.4A8.5 8.5 0 1 1 20.5 12Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M20.5 12a8.5 8.5 0 0 1-12.4 7.5L3.5 20.5l1.2-4.4A8.5 8.5 0 1 1 20.5 12Z\"/>",
  MessageCircleQuestion: "<path d=\"M20.5 12a8.5 8.5 0 0 1-12.4 7.5L3.5 20.5l1.2-4.4A8.5 8.5 0 1 1 20.5 12Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M20.5 12a8.5 8.5 0 0 1-12.4 7.5L3.5 20.5l1.2-4.4A8.5 8.5 0 1 1 20.5 12Z\"/><path d=\"M9.8 9.6a2.3 2.3 0 0 1 4.4.9c0 1.5-2.2 1.8-2.2 3.2M12 16.2h.01\"/>",
  Mic: "<rect x=\"8.5\" y=\"3\" width=\"7\" height=\"12\" rx=\"3.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"8.5\" y=\"3\" width=\"7\" height=\"12\" rx=\"3.5\"/><path d=\"M5 11.5a7 7 0 0 0 14 0M12 18.5V21\"/>",
  MicFill: "<rect x=\"8.5\" y=\"3\" width=\"7\" height=\"12\" rx=\"3.5\" fill=\"currentColor\"/><path d=\"M5 11.5a7 7 0 0 0 14 0M12 18.5V21\"/>",
  MicOff: "<path d=\"M9 9V6.5a3 3 0 0 1 5.6-1.5M15 10v1.5a3 3 0 0 1-4.6 2.5M5 11.5a7 7 0 0 0 11.5 5.3M19 11.5c0 .9-.2 1.7-.5 2.4M12 18.5V21M3.5 3.5l17 17\"/>",
  Moon: "<path d=\"M20 14.2A8.2 8.2 0 0 1 9.8 4 8.2 8.2 0 1 0 20 14.2Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M20 14.2A8.2 8.2 0 0 1 9.8 4 8.2 8.2 0 1 0 20 14.2Z\"/>",
  More: "<circle cx=\"5.5\" cy=\"12\" r=\"1.7\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"1.7\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"18.5\" cy=\"12\" r=\"1.7\" fill=\"currentColor\" stroke=\"none\"/>",
  Music: "<path d=\"M9 17.5V5.5l11-2v12M9 17.5a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0ZM20 15.5a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0Z\"/>",
  Newspaper: "<path d=\"M5.5 4.5h11a2 2 0 0 1 2 2V19.5H6.5a2 2 0 0 1-2-2V5.5a1 1 0 0 1 1-1Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M5.5 4.5h11a2 2 0 0 1 2 2V19.5H6.5a2 2 0 0 1-2-2V5.5a1 1 0 0 1 1-1Z\"/><path d=\"M18.5 9.5H20a1 1 0 0 1 1 1v7a2 2 0 0 1-2 2M8 8.5h7M8 12h7M8 15.5h4\"/>",
  Palette: "<path d=\"M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 1.6-2.1-.4-1.2.3-2.4 1.6-2.4H17a3.5 3.5 0 0 0 3.5-3.5C20.5 7 16.7 3.5 12 3.5Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 1.6-2.1-.4-1.2.3-2.4 1.6-2.4H17a3.5 3.5 0 0 0 3.5-3.5C20.5 7 16.7 3.5 12 3.5Z\"/><path d=\"M7.5 11h.01M10 7.5h.01M14.5 7.5h.01\"/>",
  PenTool: "<path d=\"M12 3.5 17.5 10l-1.5 8H8L6.5 10Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M12 3.5 17.5 10l-1.5 8H8L6.5 10Z\"/><circle cx=\"12\" cy=\"11\" r=\"1.2\"/><path d=\"M12 12.2v3M9 21h6\"/>",
  Phone: "<path d=\"M6 3.5h3l1.7 4.3-2 1.4a11 11 0 0 0 5.1 5.1l1.4-2 4.3 1.7v3A2.5 2.5 0 0 1 17 19.5 14.5 14.5 0 0 1 4.5 7 2.5 2.5 0 0 1 6 3.5Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M6 3.5h3l1.7 4.3-2 1.4a11 11 0 0 0 5.1 5.1l1.4-2 4.3 1.7v3A2.5 2.5 0 0 1 17 19.5 14.5 14.5 0 0 1 4.5 7 2.5 2.5 0 0 1 6 3.5Z\"/>",
  Play: "<path d=\"M7.5 4.8v14.4a1 1 0 0 0 1.5.9l11-7.2a1 1 0 0 0 0-1.7L9 3.9a1 1 0 0 0-1.5.9Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M7.5 4.8v14.4a1 1 0 0 0 1.5.9l11-7.2a1 1 0 0 0 0-1.7L9 3.9a1 1 0 0 0-1.5.9Z\"/>",
  Plus: "<path d=\"M12 5v14M5 12h14\"/>",
  PlusCircle: "<circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 8v8M8 12h8\"/>",
  Quote: "<path d=\"M9.5 7C6 7.5 4 10 4 13.5V18h5.5v-5.5H6.7c0-2 1-3.4 2.8-4Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M9.5 7C6 7.5 4 10 4 13.5V18h5.5v-5.5H6.7c0-2 1-3.4 2.8-4Z\"/><path d=\"M19.5 7c-3.5.5-5.5 3-5.5 6.5V18h5.5v-5.5h-2.8c0-2 1-3.4 2.8-4Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M19.5 7c-3.5.5-5.5 3-5.5 6.5V18h5.5v-5.5h-2.8c0-2 1-3.4 2.8-4Z\"/>",
  RefreshCw: "<path d=\"M19.5 11A7.5 7.5 0 0 0 6.2 6.8L4 9M4 4.5V9h4.5M4.5 13a7.5 7.5 0 0 0 13.3 4.2L20 15M20 19.5V15h-4.5\"/>",
  Repeat: "<path d=\"M4 11V9.5A2.5 2.5 0 0 1 6.5 7H19M16 4l3 3-3 3M20 13v1.5a2.5 2.5 0 0 1-2.5 2.5H5M8 20l-3-3 3-3\"/>",
  Rocket: "<path d=\"M12 3c3.8 1 6 4.6 6 8.5l-2.5 3.5h-7L6 11.5C6 7.6 8.2 4 12 3Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M12 3c3.8 1 6 4.6 6 8.5l-2.5 3.5h-7L6 11.5C6 7.6 8.2 4 12 3Z\"/><circle cx=\"12\" cy=\"9.5\" r=\"1.6\"/><path d=\"M8.5 15 6.5 20l3.5-2M15.5 15l2 5-3.5-2M12 17.5V21\"/>",
  Search: "<circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"m15.5 15.5 5 5\"/>",
  Send: "<path d=\"m21 3.5-9.5 17-2.7-7.3L1.5 10.5Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"m21 3.5-9.5 17-2.7-7.3L1.5 10.5Z\"/><path d=\"m21 3.5-12.2 9.7\"/>",
  Share: "<circle cx=\"6\" cy=\"12\" r=\"2.6\"/><circle cx=\"17.5\" cy=\"5.5\" r=\"2.6\"/><circle cx=\"17.5\" cy=\"18.5\" r=\"2.6\"/><path d=\"m8.3 10.8 7-4M8.3 13.2l7 4\"/>",
  Shield: "<path d=\"M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6Z\"/>",
  ShieldAlert: "<path d=\"M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6Z\"/><path d=\"M12 8.5v4.2M12 16h.01\"/>",
  SlidersHorizontal: "<path d=\"M3.5 7h9M17.5 7h3M3.5 17h3M11.5 17h9\"/><circle cx=\"15\" cy=\"7\" r=\"2.3\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"15\" cy=\"7\" r=\"2.3\"/><circle cx=\"9\" cy=\"17\" r=\"2.3\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"9\" cy=\"17\" r=\"2.3\"/>",
  Smartphone: "<rect x=\"6.5\" y=\"2.5\" width=\"11\" height=\"19\" rx=\"3\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"6.5\" y=\"2.5\" width=\"11\" height=\"19\" rx=\"3\"/><path d=\"M10.5 18.5h3\"/>",
  Sparkles: "<path d=\"M12.00 2.50L13.91 7.38L18.72 5.28L16.62 10.09L21.50 12.00L16.62 13.91L18.72 18.72L13.91 16.62L12.00 21.50L10.09 16.62L5.28 18.72L7.38 13.91L2.50 12.00L7.38 10.09L5.28 5.28L10.09 7.38Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M12.00 2.50L13.91 7.38L18.72 5.28L16.62 10.09L21.50 12.00L16.62 13.91L18.72 18.72L13.91 16.62L12.00 21.50L10.09 16.62L5.28 18.72L7.38 13.91L2.50 12.00L7.38 10.09L5.28 5.28L10.09 7.38Z\"/>",
  Square: "<rect x=\"5\" y=\"5\" width=\"14\" height=\"14\" rx=\"3.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"5\" y=\"5\" width=\"14\" height=\"14\" rx=\"3.5\"/>",
  SquarePlus: "<rect x=\"3.5\" y=\"3.5\" width=\"17\" height=\"17\" rx=\"4\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"3.5\" y=\"3.5\" width=\"17\" height=\"17\" rx=\"4\"/><path d=\"M12 8v8M8 12h8\"/>",
  Star: "<path d=\"M12.00 3.10L14.47 9.20L21.04 9.66L15.99 13.90L17.58 20.29L12.00 16.80L6.42 20.29L8.01 13.90L2.96 9.66L9.53 9.20Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M12.00 3.10L14.47 9.20L21.04 9.66L15.99 13.90L17.58 20.29L12.00 16.80L6.42 20.29L8.01 13.90L2.96 9.66L9.53 9.20Z\"/>",
  Stop: "<rect x=\"6\" y=\"6\" width=\"12\" height=\"12\" rx=\"3\" fill=\"currentColor\" stroke=\"none\"/>",
  Sun: "<circle cx=\"12\" cy=\"12\" r=\"4\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4\"/>",
  Tag: "<path d=\"M3.5 12.5v-7a2 2 0 0 1 2-2h7l8 8a2 2 0 0 1 0 2.8l-6.2 6.2a2 2 0 0 1-2.8 0Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M3.5 12.5v-7a2 2 0 0 1 2-2h7l8 8a2 2 0 0 1 0 2.8l-6.2 6.2a2 2 0 0 1-2.8 0Z\"/><path d=\"M8 8h.01\"/>",
  ThumbsDown: "<g transform=\"rotate(180 12 12)\"><path d=\"M8 11v9.5H4.5V11Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M8 11v9.5H4.5V11Z\"/><path d=\"M8 11 11.5 4c1.7 0 2.7 1.3 2.4 3L13.5 10H18a2.5 2.5 0 0 1 2.4 3l-1.2 5.5A2.5 2.5 0 0 1 16.8 20.5H8\"/></g>",
  ThumbsUp: "<path d=\"M8 11v9.5H4.5V11Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M8 11v9.5H4.5V11Z\"/><path d=\"M8 11 11.5 4c1.7 0 2.7 1.3 2.4 3L13.5 10H18a2.5 2.5 0 0 1 2.4 3l-1.2 5.5A2.5 2.5 0 0 1 16.8 20.5H8\"/>",
  Timer: "<circle cx=\"12\" cy=\"13.5\" r=\"7.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"13.5\" r=\"7.5\"/><path d=\"M12 9.5v4l2.5 1.5M9.5 3h5M12 3v3\"/>",
  Trash2: "<path d=\"M5.5 7h13l-1 12a2 2 0 0 1-2 1.8h-7a2 2 0 0 1-2-1.8Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M5.5 7h13l-1 12a2 2 0 0 1-2 1.8h-7a2 2 0 0 1-2-1.8Z\"/><path d=\"M4 7h16M9.5 7V4.5h5V7M10 11v5.5M14 11v5.5\"/>",
  Trophy: "<path d=\"M7.5 4h9v6a4.5 4.5 0 0 1-9 0Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M7.5 4h9v6a4.5 4.5 0 0 1-9 0Z\"/><path d=\"M7.5 6H4.5v1.5a3 3 0 0 0 3 3M16.5 6h3v1.5a3 3 0 0 1-3 3M12 14.5V18M8.5 20.5h7M9.5 18h5\"/>",
  Type: "<path d=\"M5 7.5V5h14v2.5M12 5v14M9 19h6\"/>",
  Undo: "<path d=\"M8.5 5 4 9.5 8.5 14M4 9.5h9.5a6 6 0 0 1 0 12H9\"/>",
  Upload: "<path d=\"M12 15.5V4.5M7.5 9 12 4.5 16.5 9M4.5 19.5h15\"/>",
  UploadCloud: "<path d=\"M7.5 17.5a4.5 4.5 0 0 1-.8-8.9A6 6 0 0 1 18.3 10a3.8 3.8 0 0 1-.8 7.5\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M7.5 17.5a4.5 4.5 0 0 1-.8-8.9A6 6 0 0 1 18.3 10a3.8 3.8 0 0 1-.8 7.5\"/><path d=\"M12 20.5v-8M9 15.5l3-3 3 3\"/>",
  User: "<circle cx=\"12\" cy=\"8\" r=\"4\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4.5 20.5a7.5 7.5 0 0 1 15 0\"/>",
  UserCog: "<circle cx=\"9.5\" cy=\"8\" r=\"3.8\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"9.5\" cy=\"8\" r=\"3.8\"/><path d=\"M3 20a6.5 6.5 0 0 1 8.5-6.2\"/><circle cx=\"17.5\" cy=\"17\" r=\"2.2\"/><path d=\"M17.5 12.8v1.3M17.5 20v1.3M13.8 15l1.1.7M20.1 18.3l1.1.7M13.8 19l1.1-.7M20.1 15.7l1.1-.7\"/>",
  UserPlus: "<circle cx=\"9.5\" cy=\"8\" r=\"4\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"9.5\" cy=\"8\" r=\"4\"/><path d=\"M2.5 20.5a7 7 0 0 1 12-4.8M18.5 9v6M15.5 12h6\"/>",
  Vibrate: "<rect x=\"8\" y=\"3.5\" width=\"8\" height=\"17\" rx=\"2.2\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><rect x=\"8\" y=\"3.5\" width=\"8\" height=\"17\" rx=\"2.2\"/><path d=\"M4 8v8M1.8 10v4M20 8v8M22.2 10v4\"/>",
  Volume2: "<path d=\"M4 9.5v5h3.5L12.5 19V5L7.5 9.5Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M4 9.5v5h3.5L12.5 19V5L7.5 9.5Z\"/><path d=\"M16 9a4.2 4.2 0 0 1 0 6M18.8 6.5a8 8 0 0 1 0 11\"/>",
  WifiOff: "<path d=\"M5 12.5A10 10 0 0 1 8.5 10.4M2 9a15 15 0 0 1 4-2.3M10.5 5.2A15 15 0 0 1 22 9M16.5 12.7A10 10 0 0 1 19 14.5M8.5 16a5 5 0 0 1 5.3-1.2M12 19.5h.01M3 3l18 18\"/>",
  X: "<path d=\"M6 6l12 12M18 6 6 18\"/>",
  XCircle: "<circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m9 9 6 6M15 9l-6 6\"/>",
  Zap: "<path d=\"M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6Z\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6Z\"/>",
};

function make(name) {
  const html = { __html: PATHS[name] };
  const Cmp = ({ size = 24, strokeWidth = 1.8, className, color, style, ...rest }) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color || "currentColor"}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden={rest["aria-label"] ? undefined : "true"}
      focusable="false"
      {...rest}
      dangerouslySetInnerHTML={html}
    />
  );
  Cmp.displayName = name;
  return Cmp;
}

export const AlertCircle = make("AlertCircle");
export const AlertTriangle = make("AlertTriangle");
export const AlignLeft = make("AlignLeft");
export const AlarmClock = make("AlarmClock");
export const ArrowLeft = make("ArrowLeft");
export const ArrowRight = make("ArrowRight");
export const ArrowUpRight = make("ArrowUpRight");
export const ArrowUp = make("ArrowUp");
export const ArrowUpDown = make("ArrowUpDown");
export const Bell = make("Bell");
export const BellFill = make("BellFill");
export const BellOff = make("BellOff");
export const BellRing = make("BellRing");
export const Briefcase = make("Briefcase");
export const Bug = make("Bug");
export const Calendar = make("Calendar");
export const CalendarClock = make("CalendarClock");
export const CalendarDays = make("CalendarDays");
export const Camera = make("Camera");
export const Check = make("Check");
export const CheckCircle = make("CheckCircle");
export const CheckCircleFill = make("CheckCircleFill");
export const ChevronDown = make("ChevronDown");
export const ChevronLeft = make("ChevronLeft");
export const ChevronRight = make("ChevronRight");
export const Circle = make("Circle");
export const CircleUser = make("CircleUser");
export const Clipboard = make("Clipboard");
export const ClipboardList = make("ClipboardList");
export const Clock = make("Clock");
export const Cloud = make("Cloud");
export const CloudCheck = make("CloudCheck");
export const CloudOff = make("CloudOff");
export const Code = make("Code");
export const Coffee = make("Coffee");
export const Compass = make("Compass");
export const Download = make("Download");
export const Edit = make("Edit");
export const ExternalLink = make("ExternalLink");
export const Eye = make("Eye");
export const EyeOff = make("EyeOff");
export const FileText = make("FileText");
export const Flame = make("Flame");
export const Gift = make("Gift");
export const Globe = make("Globe");
export const HelpCircle = make("HelpCircle");
export const Heart = make("Heart");
export const Home = make("Home");
export const Hourglass = make("Hourglass");
export const Image = make("Image");
export const Info = make("Info");
export const KeyRound = make("KeyRound");
export const Keyboard = make("Keyboard");
export const Layers = make("Layers");
export const LayoutDashboard = make("LayoutDashboard");
export const LayoutGrid = make("LayoutGrid");
export const List = make("List");
export const ListChecks = make("ListChecks");
export const ListTodo = make("ListTodo");
export const Loader2 = make("Loader2");
export const Lock = make("Lock");
export const LogIn = make("LogIn");
export const LogOut = make("LogOut");
export const Mail = make("Mail");
export const MailCheck = make("MailCheck");
export const Megaphone = make("Megaphone");
export const Menu = make("Menu");
export const MessageCircle = make("MessageCircle");
export const MessageCircleQuestion = make("MessageCircleQuestion");
export const Mic = make("Mic");
export const MicFill = make("MicFill");
export const MicOff = make("MicOff");
export const Moon = make("Moon");
export const More = make("More");
export const Music = make("Music");
export const Newspaper = make("Newspaper");
export const Palette = make("Palette");
export const PenTool = make("PenTool");
export const Phone = make("Phone");
export const Play = make("Play");
export const Plus = make("Plus");
export const PlusCircle = make("PlusCircle");
export const Quote = make("Quote");
export const RefreshCw = make("RefreshCw");
export const Repeat = make("Repeat");
export const Rocket = make("Rocket");
export const Search = make("Search");
export const Send = make("Send");
export const Share = make("Share");
export const Shield = make("Shield");
export const ShieldAlert = make("ShieldAlert");
export const SlidersHorizontal = make("SlidersHorizontal");
export const Smartphone = make("Smartphone");
export const Sparkles = make("Sparkles");
export const Square = make("Square");
export const SquarePlus = make("SquarePlus");
export const Star = make("Star");
export const Stop = make("Stop");
export const Sun = make("Sun");
export const Tag = make("Tag");
export const ThumbsDown = make("ThumbsDown");
export const ThumbsUp = make("ThumbsUp");
export const Timer = make("Timer");
export const Trash2 = make("Trash2");
export const Trophy = make("Trophy");
export const Type = make("Type");
export const Undo = make("Undo");
export const Upload = make("Upload");
export const UploadCloud = make("UploadCloud");
export const User = make("User");
export const UserCog = make("UserCog");
export const UserPlus = make("UserPlus");
export const Vibrate = make("Vibrate");
export const Volume2 = make("Volume2");
export const WifiOff = make("WifiOff");
export const X = make("X");
export const XCircle = make("XCircle");
export const Zap = make("Zap");
export const CheckCircle2 = CheckCircle;
export const Edit2 = Edit;
export const Edit3 = Edit;
export const Pencil = Edit;
export const ICONS = { AlertCircle, AlertTriangle, AlignLeft, AlarmClock, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, Bell, BellFill, BellOff, BellRing, Briefcase, Bug, Calendar, CalendarClock, CalendarDays, Camera, Check, CheckCircle, CheckCircleFill, ChevronDown, ChevronLeft, ChevronRight, Circle, CircleUser, Clipboard, ClipboardList, Clock, Cloud, CloudCheck, CloudOff, Code, Coffee, Compass, Download, Edit, ExternalLink, Eye, EyeOff, FileText, Flame, Gift, Globe, HelpCircle, Heart, Home, Hourglass, Image, Info, KeyRound, Keyboard, Layers, LayoutDashboard, LayoutGrid, List, ListChecks, ListTodo, Loader2, Lock, LogIn, LogOut, Mail, MailCheck, Megaphone, Menu, MessageCircle, MessageCircleQuestion, Mic, MicFill, MicOff, Moon, More, Music, Newspaper, Palette, PenTool, Phone, Play, Plus, PlusCircle, Quote, RefreshCw, Repeat, Rocket, Search, Send, Share, Shield, ShieldAlert, SlidersHorizontal, Smartphone, Sparkles, Square, SquarePlus, Star, Stop, Sun, Tag, ThumbsDown, ThumbsUp, Timer, Trash2, Trophy, Type, Undo, Upload, UploadCloud, User, UserCog, UserPlus, Vibrate, Volume2, WifiOff, X, XCircle, Zap, CheckCircle2, Edit2, Edit3, Pencil };
