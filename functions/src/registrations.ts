import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export const approveRegistration = functions.https.onCall(async (data, context) => {
  // 1. Check if the caller is a super admin
  if (!context.auth || !context.auth.token.superAdmin) {
    throw new functions.https.HttpsError('permission-denied', 'Only super admins can approve registrations.');
  }

  const { registrationId } = data;
  if (!registrationId) {
    throw new functions.https.HttpsError('invalid-argument', 'Registration ID is required.');
  }

  const db = admin.firestore();
  const registrationRef = db.collection('registration_requests').doc(registrationId);
  const registrationDoc = await registrationRef.get();

  if (!registrationDoc.exists) {
    throw new functions.https.HttpsError('not-found', 'Registration request not found.');
  }

  const registrationData = registrationDoc.data()!;
  if (registrationData.status !== 'pending') {
    throw new functions.https.HttpsError('failed-precondition', 'Registration is not in pending status.');
  }

  try {
    // 2. Create a new Tenant in Firebase Identity Platform
    const tenant = await admin.auth().tenantManager().createTenant({
      displayName: registrationData.pharmacyName,
      allowPasswordSignup: true,
      enableEmailLinkSignin: true,
    });

    const tenantId = tenant.tenantId;

    // 3. Create the Admin user for this tenant
    const tempPassword = Math.random().toString(36).slice(-10);
    const user = await admin.auth().tenantManager().authForTenant(tenantId).createUser({
      email: registrationData.email,
      password: tempPassword,
      displayName: registrationData.pharmacistName,
      emailVerified: false,
    });

    // 4. Set Custom Claims for the user
    await admin.auth().tenantManager().authForTenant(tenantId).setCustomUserClaims(user.uid, {
      role: 'admin',
      tenantId: tenantId,
    });

    // 5. Create Pharmacy Settings in Firestore
    await db.collection('tenants').doc(tenantId).set({
      settings: {
        pharmacyName: registrationData.pharmacyName,
        pharmacyType: registrationData.pharmacyType,
        taxNumber: registrationData.taxNumber,
        commercialRecord: registrationData.commercialRecord,
        licenseNumber: registrationData.licenseNumber,
        address: registrationData.address,
        city: registrationData.city,
        phone: registrationData.phone,
        email: registrationData.email,
        pharmacistName: registrationData.pharmacistName,
        pharmacistLicense: registrationData.pharmacistLicense,
      },
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      status: 'active',
    });

    // 6. Send Welcome Email
    const resetLink = await admin.auth().tenantManager().authForTenant(tenantId).generatePasswordResetLink(registrationData.email);
    
    await resend.emails.send({
      from: process.env.EMAIL_FROM || 'Nexus Pharmacy <onboarding@nexus-pharmacy.com>',
      to: registrationData.email,
      subject: 'مرحباً بك في Nexus Pharmacy - تم تفعيل حسابك',
      html: `
        <div dir="rtl" style="font-family: sans-serif; line-height: 1.6;">
          <h1 style="color: #3b82f6;">مرحباً د. ${registrationData.pharmacistName}</h1>
          <p>يسعدنا إبلاغك بأنه تمت الموافقة على طلب انضمام صيدلية <strong>${registrationData.pharmacyName}</strong> إلى شبكة Nexus.</p>
          <p>يمكنك الآن البدء في استخدام النظام لإدارة صيدليتك بذكاء.</p>
          <div style="background: #f3f4f6; padding: 20px; border-radius: 10px; margin: 20px 0;">
            <p><strong>بيانات الدخول الخاصة بك:</strong></p>
            <p>البريد الإلكتروني: ${registrationData.email}</p>
            <p>معرف الصيدلية (Tenant ID): ${tenantId}</p>
          </div>
          <p>يرجى الضغط على الرابط التالي لتعيين كلمة المرور الخاصة بك والبدء:</p>
          <a href="${resetLink}" style="display: inline-block; background: #3b82f6; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold;">تعيين كلمة المرور</a>
          <p style="margin-top: 30px; color: #6b7280; font-size: 12px;">إذا واجهت أي مشكلة، يرجى التواصل مع الدعم الفني.</p>
        </div>
      `,
    });

    // 7. Update Registration Status
    await registrationRef.update({
      status: 'approved',
      tenantId: tenantId,
      reviewedBy: context.auth.uid,
      reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, tenantId };
  } catch (error: any) {
    console.error('Error approving registration:', error);
    throw new functions.https.HttpsError('internal', error.message || 'An error occurred during approval.');
  }
});

export const rejectRegistration = functions.https.onCall(async (data, context) => {
  if (!context.auth || !context.auth.token.superAdmin) {
    throw new functions.https.HttpsError('permission-denied', 'Only super admins can reject registrations.');
  }

  const { registrationId, reason } = data;
  if (!registrationId || !reason) {
    throw new functions.https.HttpsError('invalid-argument', 'Registration ID and reason are required.');
  }

  const db = admin.firestore();
  const registrationRef = db.collection('registration_requests').doc(registrationId);
  const registrationDoc = await registrationRef.get();

  if (!registrationDoc.exists) {
    throw new functions.https.HttpsError('not-found', 'Registration request not found.');
  }

  const registrationData = registrationDoc.data()!;

  try {
    await resend.emails.send({
      from: process.env.EMAIL_FROM || 'Nexus Pharmacy <onboarding@nexus-pharmacy.com>',
      to: registrationData.email,
      subject: 'تحديث بخصوص طلب انضمامك إلى Nexus Pharmacy',
      html: `
        <div dir="rtl" style="font-family: sans-serif; line-height: 1.6;">
          <h1 style="color: #ef4444;">عذراً د. ${registrationData.pharmacistName}</h1>
          <p>نشكرك على اهتمامك بالانضمام إلى Nexus Pharmacy.</p>
          <p>بعد مراجعة طلبك لصيدلية <strong>${registrationData.pharmacyName}</strong>، نأسف لإبلاغك بأنه لم يتم قبول الطلب في الوقت الحالي للأسباب التالية:</p>
          <div style="background: #fee2e2; padding: 20px; border-radius: 10px; margin: 20px 0; color: #b91c1c;">
            <p>${reason}</p>
          </div>
          <p>يمكنك مراجعة البيانات والمستندات وإعادة التقديم مرة أخرى.</p>
          <p style="margin-top: 30px; color: #6b7280; font-size: 12px;">مع تحيات فريق Nexus.</p>
        </div>
      `,
    });

    await registrationRef.update({
      status: 'rejected',
      rejectionReason: reason,
      reviewedBy: context.auth.uid,
      reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true };
  } catch (error: any) {
    console.error('Error rejecting registration:', error);
    throw new functions.https.HttpsError('internal', error.message || 'An error occurred during rejection.');
  }
});
