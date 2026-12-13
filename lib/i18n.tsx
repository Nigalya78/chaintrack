"use client"

import React, { createContext, useCallback, useContext, useEffect, useState } from "react"
import { cn } from "@/lib/utils"

export type WebLanguage = "en" | "ta"

const LANG_KEY = "chaintrack_language"

export const WEB_TRANSLATIONS = {
  en: {
    // Sidebar / TopBar
    brandSub: "Jewellery Management",
    grpOperations: "Operations",
    grpStock: "Stock",
    grpDirectory: "Directory",
    navDashboard: "Dashboard",
    navPurchases: "Purchases",
    navLabour: "Labour",
    navFinishing: "Finishing",
    navSales: "Sales",
    navInventory: "Inventory",
    navAdjustments: "Adjustments",
    navChainTypes: "Chain Types",
    navLabourers: "Labourers",
    navVendors: "Vendors",
    navShops: "Shops",
    navSuppliers: "Suppliers",
    navProfile: "Profile",
    signOut: "Sign Out",

    // Common
    add: "Add",
    cancel: "Cancel",
    save: "Save",
    saveChanges: "Save Changes",
    edit: "Edit",
    delete: "Delete",
    saving: "Saving…",
    deleting: "Deleting…",
    loading: "Loading…",
    optional: "Optional",
    active: "Active",
    inactive: "Inactive",
    pcs: "pcs",
    kg: "kg",
    chains: "chains",
    recordsSuffix: "records",
    notSet: "Not set",
    totalLabel: "Total",
    cannotUndo: "This action cannot be undone.",

    // Language
    languageTitle: "App Language",
    languageSubtitle: "Choose English or தமிழ்",

    // Auth & Setup
    signInHeading: "Sign in to your account",
    emailLabel: "Email",
    passwordLabel: "Password",
    forgotPassword: "Forgot password?",
    signingIn: "Signing in…",
    signInBtn: "Sign In",
    noAccount: "Don't have an account?",
    createOne: "Create one",
    invalidCreds: "Invalid email or password.",

    createAccountHeading: "Create your account",
    businessNameLabel: "Business Name",
    ownerNameLabel: "Owner Name",
    phoneLabel: "Phone",
    confirmPasswordLabel: "Confirm Password",
    creatingAccount: "Creating account…",
    createAccountBtn: "Create Account",
    alreadyAccount: "Already have an account?",
    regFailed: "Registration failed.",

    resetPasswordHeading: "Reset password",
    resetPasswordDesc: "Enter your email and choose a new password.",
    newPasswordLabel: "New Password",
    updating: "Updating…",
    updatePasswordBtn: "Update Password",
    passwordUpdatedTitle: "Password updated!",
    passwordUpdatedSub: "You can now sign in with your new password.",
    goToSignIn: "Go to Sign In",
    rememberedIt: "Remembered it?",

    setupHeading: "Business Setup",
    completeSetup: "Complete Setup",
    setupPendingBannerTitle: "Business Setup Pending",
    setupPendingBannerCta: "Complete Setup →",

    // Dashboard
    businessOverview: "Business overview",
    rawMaterial: "Raw material",
    revenue: "Revenue",
    workforce: "Workforce",
    suppliersCountSuffix: "suppliers",
    finishedLabel: "finished",
    monthlySales: "Monthly Sales",
    last6Months: "Last 6 months (₹)",
    chainDistribution: "Chain Distribution",
    finishedStockByType: "Finished stock by chain type",
    failedDashboard: "Failed to load dashboard data.",

    // Profile
    profileTitle: "Profile",
    profileSubtitle: "Account and business details",
    setupPendingSub: "Finish your initial business, stock, and rate details",
    businessDetailsTitle: "Business Details",
    businessDetailsSub: "Used across bills, vouchers, and records",
    ownerPrefix: "Owner",
    addressLabel: "Address",
    accountEmailLabel: "Account Email",
    editBusinessTitle: "Edit Business Details",
    editBusinessSub: "Update your shop name, contact info, or business image",
    uploadBusinessImg: "Upload Business Image",
    uploading: "Uploading…",
    removeImage: "Remove image",
    signOutConfirmMsg: "Are you sure you want to sign out of ChainTrack?",
    devicesTitle: "Signed-in devices",
    devicesSub: "Devices that can open this account",
    thisDevice: "This device",
    lastActive: "Last active",
    logOutBtn: "Log out",
    logOutDeviceMsg: "Log out this device?",
    logOutAllBtn: "Log out of all devices",
    logOutAllMsg: "Every device, including this one, will have to sign in again.",
    activityTitle: "Login activity",
    activitySub: "Last 20 sign-in tries",
    loginOk: "Success",
    loginFail: "Failed",
    noActivity: "No activity yet",
    keepSignedInLabel: "Stay signed in on other devices",
    tooManyTries: "Too many wrong tries. Try again after 15 minutes.",

    // Inventory & Adjustments & Chain Types
    inventoryTitle: "Inventory",
    inventorySubtitle: "Live stock levels",
    rawMaterialKanni: "Raw material",
    kanniKg: "Kanni (kg)",
    unfinishedChains: "Unfinished Chains",
    finishedChains: "Finished Chains",
    adjustmentsTitle: "Adjustments",
    adjustmentsSubtitle: "Opening balance & manual stock corrections",
    editOpening: "Edit Opening",
    editOpeningTitle: "Edit Opening Balance",
    editOpeningSub: "Adjustments apply safely by delta",
    saveOpening: "Save Opening Balance",
    newAdjustment: "New Adjustment",
    inventoryItem: "Inventory Item",
    typeLabel: "Type",
    addStock: "Add Stock",
    removeStock: "Remove Stock",
    quantityLabel: "Quantity",
    dateLabel: "Date",
    reasonLabel: "Reason",
    reasonPlaceholder: "e.g. Damaged stock, count correction",
    historyTitle: "History",
    colDate: "Date",
    colType: "Type",
    colAction: "Action",
    colQty: "Qty",
    colReason: "Reason",
    badgeAdded: "Added",
    badgeRemoved: "Removed",
    chainTypesTitle: "Chain Types",
    chainTypesSub: "Configure custom chain types & chains per kg",
    newChainType: "New Chain Type",
    typeNameLabel: "Name",
    typeNamePlaceholder: "e.g. OT, Medium",
    chainsPerKgLabel: "Chains per Kg",
    saveChainType: "Save Chain Type",
    configuredChainTypes: "Configured Chain Types",
    activeInForms: "Active in transaction & rate forms",
    deleteChainType: "Delete Chain Type",
    deleteChainTypeDesc: "Unused chain types can be deleted.",

    // Operations
    purchasesTitle: "Purchases",
    purchasesSub: "Raw material supplier purchases",
    newPurchase: "New Purchase",
    supplierLabel: "Supplier",
    selectSupplier: "Select supplier",
    chainTypeLabel: "Chain Type",
    kilogramsLabel: "Kilograms",
    pricePerKgLabel: "Price per Kg (₹)",
    purchaseHistory: "Purchase History",

    labourTxTitle: "Labour Transactions",
    labourTxSub: "Track chains issued & returned by workers",
    newLabourTx: "New Labour Transaction",
    labourerLabel: "Labourer",
    selectLabourer: "Select labourer",
    chainsGivenLabel: "Chains Given",
    chainsReceivedLabel: "Chains Received",
    notesLabel: "Notes",
    saveTx: "Save Transaction",

    finishingTxTitle: "Finishing Transactions",
    finishingTxSub: "Track finishing vendor dispatch & returns",
    newFinishingTx: "New Finishing Transaction",
    finishingVendorLabel: "Finishing Vendor",
    selectVendor: "Select vendor",
    finishedReceivedLabel: "Finished Received",
    ratePerChainLabel: "Rate / Chain (₹)",
    finishingRateRequired: "Enter the finishing rate for at least one chain type.",
    navExpenses: "Expenses",
    navReports: "Monthly Report",
    expensesTitle: "Other Expenses",
    expensesSub: "Raw materials, petrol and other business costs",
    newExpense: "New Expense",
    amountLabel: "Amount (₹)",
    expenseNoteLabel: "Note / Reason",
    expenseNotePlaceholder: "e.g. Petrol for delivery",
    expensesTotalLabel: "Total expenses",
    noExpensesYet: "No expenses yet.",
    reportsTitle: "Monthly Report",
    reportsSub: "Month-wise sales, costs, expenses and profit",
    monthCol: "Month",
    salesCol: "Sales",
    kanniCol: "Kanni",
    labourCostCol: "Labour",
    finishingCostCol: "Finishing",
    showMore: "Show more",
    expensesCol: "Expenses",
    profitCol: "Profit",
    allTotalLabel: "All months",
    totalsByPerson: "Totals by person",
    fromLabel: "From",
    toLabel: "To",
    clearBtn: "Clear",
    givenCol: "Given",
    receivedCol: "Received",
    kgBoughtCol: "Kg bought",
    amountCol: "Amount",
    noActivityInRange: "No activity in this period.",
    deleteEntryMsg: "Delete this entry? The stock will be corrected automatically.",
    deleteExpenseMsg: "Delete this expense?",

    salesTitle: "Sales",
    salesSub: "Track finished chain sales to shops",
    newSale: "New Sale",
    shopLabel: "Shop",
    selectShop: "Select shop",
    chainsSoldLabel: "Chains Sold",
    saveSale: "Save Sale",

    // Directory
    nameLabel: "Name",
    areaLabel: "Area",
    statusLabel: "Status",
    noPhone: "No phone",
    noRatesSet: "No rates set",
    rateSuffix: "Rate (₹)",
  },
  ta: {
    // Sidebar / TopBar
    brandSub: "செயின் தொழில் மேலாண்மை",
    grpOperations: "நடவடிக்கைகள்",
    grpStock: "ஸ்டாக்",
    grpDirectory: "பட்டியல்",
    navDashboard: "முகப்பு",
    navPurchases: "கொள்முதல்",
    navLabour: "கூலி / ஆட்கள்",
    navFinishing: "பினிஷிங்",
    navSales: "விற்பனை",
    navInventory: "ஸ்டாக் இருப்பு",
    navAdjustments: "திருத்தங்கள்",
    navChainTypes: "செயின் வகைகள்",
    navLabourers: "தொழிலாளர்கள்",
    navVendors: "வியாபாரிகள்",
    navShops: "கடைகள்",
    navSuppliers: "சப்ளையர்கள்",
    navProfile: "சுயவிவரம்",
    signOut: "வெளியேறு",

    // Common
    add: "சேர்",
    cancel: "ரத்து",
    save: "சேமி",
    saveChanges: "மாற்றத்தை சேமி",
    edit: "திருத்து",
    delete: "நீக்கு",
    saving: "சேமிக்கப்படுகிறது…",
    deleting: "நீக்கப்படுகிறது…",
    loading: "ஏற்றப்படுகிறது…",
    optional: "விருப்பம்",
    active: "செயலில்",
    inactive: "நிறுத்தம்",
    pcs: "எண்",
    kg: "கி.கி",
    chains: "செயின்",
    recordsSuffix: "பதிவுகள்",
    notSet: "அமைக்கவில்லை",
    totalLabel: "மொத்தம்",
    cannotUndo: "இந்த செயலை திரும்பப் பெற முடியாது.",

    // Language
    languageTitle: "செயலி மொழி (Language)",
    languageSubtitle: "English அல்லது தமிழ் தேர்வு செய்க",

    // Auth & Setup
    signInHeading: "உங்கள் கணக்கில் உள்நுழைக",
    emailLabel: "இமெயில் (Email)",
    passwordLabel: "பாஸ்வேர்ட் (Password)",
    forgotPassword: "பாஸ்வேர்ட் மறந்துவிட்டதா?",
    signingIn: "உள்நுழைகிறது…",
    signInBtn: "உள்நுழைக",
    noAccount: "கணக்கு இல்லையா?",
    createOne: "புதிதாக தொடங்கு",
    invalidCreds: "இமெயில் அல்லது பாஸ்வேர்ட் தவறானது.",

    createAccountHeading: "புதிய கணக்கு உருவாக்கு",
    businessNameLabel: "கடை / நிறுவனப் பெயர்",
    ownerNameLabel: "உரிமையாளர் பெயர்",
    phoneLabel: "போன் நம்பர்",
    confirmPasswordLabel: "பாஸ்வேர்ட் உறுதி செய்க",
    creatingAccount: "கணக்கு உருவாக்கப்படுகிறது…",
    createAccountBtn: "கணக்கு தொடங்கு",
    alreadyAccount: "ஏற்கனவே கணக்கு உள்ளதா?",
    regFailed: "பதிவு தோல்வியடைந்தது.",

    resetPasswordHeading: "பாஸ்வேர்ட் மாற்று",
    resetPasswordDesc: "இமெயில் மற்றும் புதிய பாஸ்வேர்ட் உள்ளிடவும்.",
    newPasswordLabel: "புதிய பாஸ்வேர்ட்",
    updating: "மாற்றப்படுகிறது…",
    updatePasswordBtn: "பாஸ்வேர்ட் சேமி",
    passwordUpdatedTitle: "பாஸ்வேர்ட் மாற்றப்பட்டது!",
    passwordUpdatedSub: "இப்போது புதிய பாஸ்வேர்டுடன் உள்நுழையலாம்.",
    goToSignIn: "உள்நுழை பக்கத்திற்கு செல்",
    rememberedIt: "நினைவிருக்கா?",

    setupHeading: "தொழில் அமைப்பு",
    completeSetup: "அமைப்பை முடி",
    setupPendingBannerTitle: "தொழில் அமைப்பு பாக்கி உள்ளது",
    setupPendingBannerCta: "அமைப்பை முடி →",

    // Dashboard
    businessOverview: "தொழில் சுருக்கம்",
    rawMaterial: "கச்சா சரக்கு",
    revenue: "மொத்த வரவு",
    workforce: "வேலை ஆட்கள்",
    suppliersCountSuffix: "சப்ளையர்",
    finishedLabel: "தயார்",
    monthlySales: "மாதாந்திர விற்பனை",
    last6Months: "கடந்த 6 மாதங்கள் (₹)",
    chainDistribution: "செயின் வகை பிரிவு",
    finishedStockByType: "வகையின் அடிப்படையில் தயார் ஸ்டாக்",
    failedDashboard: "முகப்பு தகவலை ஏற்ற முடியவில்லை.",

    // Profile
    profileTitle: "சுயவிவரம்",
    profileSubtitle: "கணக்கு மற்றும் தொழில் விவரங்கள்",
    setupPendingSub: "ஆரம்ப தொழில், ஸ்டாக் மற்றும் ரேட் விவரங்களை பூர்த்தி செய்க",
    businessDetailsTitle: "தொழில் விவரங்கள்",
    businessDetailsSub: "பில் மற்றும் கணக்குகளில் பயன்படுத்தப்படும்",
    ownerPrefix: "உரிமையாளர்",
    addressLabel: "முகவரி",
    accountEmailLabel: "கணக்கு இமெயில்",
    editBusinessTitle: "தொழில் விவரத்தை திருத்து",
    editBusinessSub: "கடை பெயர், போன் மற்றும் முகவரியை மாற்றவும்",
    uploadBusinessImg: "கடை படம் சேர்",
    uploading: "ஏற்றப்படுகிறது…",
    removeImage: "படத்தை நீக்கு",
    signOutConfirmMsg: "ChainTrack கணக்கிலிருந்து வெளியேற வேண்டுமா?",
    devicesTitle: "உள்நுழைந்த சாதனங்கள்",
    devicesSub: "இந்தக் கணக்கைத் திறக்கக்கூடிய சாதனங்கள்",
    thisDevice: "இந்தச் சாதனம்",
    lastActive: "கடைசியாகப் பயன்படுத்தியது",
    logOutBtn: "வெளியேறு",
    logOutDeviceMsg: "இந்தச் சாதனத்திலிருந்து வெளியேறவா?",
    logOutAllBtn: "அனைத்துச் சாதனங்களிலிருந்தும் வெளியேறு",
    logOutAllMsg: "இந்தச் சாதனம் உட்பட அனைத்திலும் மீண்டும் உள்நுழைய வேண்டும்.",
    activityTitle: "உள்நுழைவு பதிவு",
    activitySub: "கடைசி 20 உள்நுழைவு முயற்சிகள்",
    loginOk: "வெற்றி",
    loginFail: "தோல்வி",
    noActivity: "பதிவு எதுவும் இல்லை",
    keepSignedInLabel: "மற்ற சாதனங்களில் உள்நுழைந்தே இருக்கவும்",
    tooManyTries: "பலமுறை தவறான முயற்சி. 15 நிமிடங்கள் கழித்து முயற்சிக்கவும்.",

    // Inventory & Adjustments & Chain Types
    inventoryTitle: "ஸ்டாக் இருப்பு",
    inventorySubtitle: "தற்போதைய ஸ்டாக் அளவு",
    rawMaterialKanni: "கன்னி (Raw)",
    kanniKg: "கன்னி (கி.கி)",
    unfinishedChains: "பினிஷ் ஆகாத செயின்",
    finishedChains: "தயார் செயின்",
    adjustmentsTitle: "திருத்தங்கள்",
    adjustmentsSubtitle: "ஆரம்ப ஸ்டாக் & நேரடி திருத்தங்கள்",
    editOpening: "ஆரம்ப ஸ்டாக்",
    editOpeningTitle: "ஆரம்ப ஸ்டாக் திருத்தம்",
    editOpeningSub: "மாற்றங்கள் பாதுகாப்பாக கணக்கிடப்படும்",
    saveOpening: "ஆரம்ப ஸ்டாக் சேமி",
    newAdjustment: "புதிய திருத்தம்",
    inventoryItem: "ஸ்டாக் வகை",
    typeLabel: "செயல்",
    addStock: "ஸ்டாக் சேர் (+)",
    removeStock: "ஸ்டாக் குறை (-)",
    quantityLabel: "அளவு",
    dateLabel: "தேதி",
    reasonLabel: "காரணம்",
    reasonPlaceholder: "எ.கா. சேதம், எண்ணிக்கை சரிபார்ப்பு",
    historyTitle: "வரலாறு",
    colDate: "தேதி",
    colType: "வகை",
    colAction: "செயல்",
    colQty: "அளவு",
    colReason: "காரணம்",
    badgeAdded: "சேர்க்கப்பட்டது",
    badgeRemoved: "குறைக்கப்பட்டது",
    chainTypesTitle: "செயின் வகைகள்",
    chainTypesSub: "1 கிலோவுக்கு எத்தனை செயின் என அமைக்கவும்",
    newChainType: "புதிய செயின் வகை",
    typeNameLabel: "பெயர்",
    typeNamePlaceholder: "எ.கா. OT, Medium",
    chainsPerKgLabel: "1 கிலோ செயின் எண்ணிக்கை",
    saveChainType: "வகையை சேமி",
    configuredChainTypes: "உள்ள செயின் வகைகள்",
    activeInForms: "படிவங்களில் காட்டு",
    deleteChainType: "செயின் வகையை நீக்கு",
    deleteChainTypeDesc: "பயன்படுத்தாத வகைகளை நீக்கலாம்.",

    // Operations
    purchasesTitle: "கொள்முதல்",
    purchasesSub: "சப்ளையரிடம் கச்சா சரக்கு வாங்கியது",
    newPurchase: "புதிய கொள்முதல்",
    supplierLabel: "சப்ளையர்",
    selectSupplier: "சப்ளையரை தேர்வு செய்க",
    chainTypeLabel: "செயின் வகை",
    kilogramsLabel: "கிலோ (Kg)",
    pricePerKgLabel: "கிலோ விலை (₹)",
    purchaseHistory: "கொள்முதல் பட்டியல்",

    labourTxTitle: "தொழிலாளர் கணக்கு",
    labourTxSub: "கொடுத்த மற்றும் திரும்பப் பெற்ற செயின் கணக்கு",
    newLabourTx: "புதிய தொழிலாளர் கணக்கு",
    labourerLabel: "தொழிலாளர்",
    selectLabourer: "தொழிலாளரை தேர்வு செய்க",
    chainsGivenLabel: "கொடுத்த செயின்",
    chainsReceivedLabel: "திரும்பப் பெற்றது",
    notesLabel: "குறிப்பு",
    saveTx: "கணக்கை சேமி",

    finishingTxTitle: "பினிஷிங் கணக்கு",
    finishingTxSub: "பினிஷிங் வியாபாரிகளுக்கு அனுப்பிய & வந்த கணக்கு",
    newFinishingTx: "புதிய பினிஷிங் கணக்கு",
    finishingVendorLabel: "பினிஷிங் வியாபாரி",
    selectVendor: "வியாபாரியை தேர்வு செய்க",
    finishedReceivedLabel: "பினிஷ் ஆகி வந்தது",
    ratePerChainLabel: "செயின் ஒன்றுக்கு கூலி (₹)",
    finishingRateRequired: "குறைந்தது ஒரு செயின் வகைக்கு பினிஷிங் கூலியை உள்ளிடவும்.",
    navExpenses: "செலவுகள்",
    navReports: "மாதாந்திர அறிக்கை",
    expensesTitle: "மற்ற செலவுகள்",
    expensesSub: "மூலப்பொருள், பெட்ரோல் மற்றும் பிற செலவுகள்",
    newExpense: "புதிய செலவு",
    amountLabel: "தொகை (₹)",
    expenseNoteLabel: "குறிப்பு / காரணம்",
    expenseNotePlaceholder: "எ.கா. டெலிவரிக்கு பெட்ரோல்",
    expensesTotalLabel: "மொத்த செலவு",
    noExpensesYet: "இன்னும் செலவுகள் இல்லை.",
    reportsTitle: "மாதாந்திர அறிக்கை",
    reportsSub: "மாதவாரி விற்பனை, செலவு மற்றும் லாபம்",
    monthCol: "மாதம்",
    salesCol: "விற்பனை",
    kanniCol: "கன்னி",
    labourCostCol: "கூலி",
    finishingCostCol: "பினிஷிங்",
    showMore: "மேலும் காட்டு",
    expensesCol: "செலவுகள்",
    profitCol: "லாபம்",
    allTotalLabel: "அனைத்து மாதங்கள்",
    totalsByPerson: "நபர் வாரியான மொத்தம்",
    fromLabel: "தொடக்கம்",
    toLabel: "முடிவு",
    clearBtn: "அழி",
    givenCol: "கொடுத்தது",
    receivedCol: "பெற்றது",
    kgBoughtCol: "வாங்கிய கிலோ",
    amountCol: "தொகை",
    noActivityInRange: "இந்த காலத்தில் பதிவுகள் இல்லை.",
    deleteEntryMsg: "இந்த பதிவை நீக்கவா? ஸ்டாக் தானாக சரி செய்யப்படும்.",
    deleteExpenseMsg: "இந்த செலவை நீக்கவா?",

    salesTitle: "விற்பனை",
    salesSub: "கடைகளுக்கு விற்ற தயார் செயின் கணக்கு",
    newSale: "புதிய விற்பனை",
    shopLabel: "கடை",
    selectShop: "கடையை தேர்வு செய்க",
    chainsSoldLabel: "விற்ற செயின்",
    saveSale: "விற்பனை சேமி",

    // Directory
    nameLabel: "பெயர்",
    areaLabel: "ஊர் / பகுதி",
    statusLabel: "நிலை",
    noPhone: "போன் இல்லை",
    noRatesSet: "ரேட் அமைக்கவில்லை",
    rateSuffix: "ரேட் (₹)",
  },
} as const

export type WebTranslationKey = keyof typeof WEB_TRANSLATIONS.en

type WebLanguageContextValue = {
  lang: WebLanguage
  setLang: (next: WebLanguage) => void
  t: (key: WebTranslationKey) => string
}

const WebLanguageContext = createContext<WebLanguageContextValue | null>(null)

export function WebLanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<WebLanguage>("en")

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY)
      if (saved === "ta" || saved === "en") setLangState(saved)
    } catch {
      // ignore storage errors
    }
  }, [])

  const setLang = useCallback((next: WebLanguage) => {
    setLangState(next)
    try {
      localStorage.setItem(LANG_KEY, next)
    } catch {
      // ignore storage errors
    }
  }, [])

  const t = useCallback(
    (key: WebTranslationKey) => WEB_TRANSLATIONS[lang][key] ?? WEB_TRANSLATIONS.en[key],
    [lang]
  )

  return (
    <WebLanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </WebLanguageContext.Provider>
  )
}

export function useWebLanguage() {
  const ctx = useContext(WebLanguageContext)
  if (!ctx) {
    throw new Error("useWebLanguage must be used within WebLanguageProvider")
  }
  return ctx
}

export function WebLanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useWebLanguage()
  return (
    <div
      className={cn(
        "inline-flex rounded-lg border border-border bg-[hsl(38,22%,94%)] p-1 gap-1",
        compact ? "w-auto" : "w-full"
      )}
    >
      {(
        [
          { code: "en" as const, label: "English" },
          { code: "ta" as const, label: "தமிழ்" },
        ]
      ).map((opt) => {
        const active = lang === opt.code
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLang(opt.code)}
            className={cn(
              "rounded-md font-semibold transition-colors",
              compact ? "px-2.5 py-1 text-xs" : "flex-1 py-2 px-3 text-sm",
              active
                ? "bg-[hsl(214,32%,17%)] text-white shadow-sm"
                : "text-[hsl(var(--foreground-muted))] hover:text-foreground"
            )}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
