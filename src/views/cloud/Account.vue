<template>
  <p v-if="checking" class="empty-state" role="status">{{ $ui("正在检查会话…") }}</p>
  <div v-else-if="session && !session.termsAccepted && !['privacy', 'delete', 'wallet'].includes(section)" class="account-panel">
    <section class="work-panel accept-panel">
      <span class="status-pill">{{ $ui("需要确认") }}</span>
      <h2>{{ $ui("接受《Nexa Cloud 服务条款 v1.1》") }}</h2>
      <p>{{ $ui("在继续使用账户功能前，请阅读并接受当前生效的服务条款。《") }}<router-link to="/legal/privacy">{{ $ui("隐私政策") }}</router-link>{{ $ui("》说明了数据处理方式，将随接受一并记录。") }}</p>
      <label class="accept-check"><input type="checkbox" v-model="acceptChecked" />{{ $ui("我已阅读并接受《") }}<router-link to="/legal/terms">{{ $ui("Nexa Cloud 服务条款 v1.1") }}</router-link>{{ $ui("》，并知悉《隐私政策》的内容。") }}</label>
      <p v-if="error" class="form-error" role="alert">{{ $ui(error) }}</p>
      <button class="primary-button" :disabled="busy || !acceptChecked" @click="accept">{{ $ui("接受并继续") }}</button>
      <p><router-link to="/account?section=privacy">{{ $ui("隐私与数据") }}</router-link> · <router-link to="/account?section=wallet">{{ $ui("管理订阅") }}</router-link> · <router-link to="/account/delete">{{ $ui("注销账户") }}</router-link></p>
    </section>
  </div>
  <div v-else-if="session" class="account-layout">
    <aside class="account-navigation">
      <nav class="account-nav" :aria-label="$ui('账户导航')">
        <router-link :to="sectionLink('overview')" :class="{ active: section === 'overview' }" :aria-current="section === 'overview' ? 'page' : undefined"><span class="account-nav-icon" aria-hidden="true"><KoiIcon name="home" /></span>{{ $ui('账户概览') }}</router-link>
        <div v-for="group in navGroups" :key="group.label" class="account-nav-group">
          <p class="account-nav-label">{{ $ui(group.label) }}</p>
          <router-link v-for="item in group.items" :key="item.key" :to="sectionLink(item.key)" :class="{ active: selectedSection === item.key }" :aria-current="selectedSection === item.key ? 'page' : undefined"><span class="account-nav-icon" aria-hidden="true"><KoiIcon :name="item.icon" /></span>{{ $ui(item.label) }}</router-link>
        </div>
      </nav>
      <label class="account-mobile-nav">{{ $ui('账户导航') }}<select :value="selectedSection" @change="navigateSection"><option value="overview">{{ $ui('账户概览') }}</option><optgroup v-for="group in navGroups" :key="group.label" :label="$ui(group.label)"><option v-for="item in group.items" :key="item.key" :value="item.key">{{ $ui(item.label) }}</option></optgroup></select></label>
    </aside>
    <div class="account-panel">
      <p v-if="error" class="form-error" role="alert">{{ $ui(error) }}</p>

      <template v-if="section === 'overview'">
        <section class="work-panel"><div class="overview-hero"><span class="overview-avatar" aria-hidden="true">{{ (session.name || 'N')[0].toUpperCase() }}</span><div><p class="eyebrow">{{ $ui('账户概览') }}</p><h1>{{ session.name }}</h1><p class="overview-mail">{{ session.email || $ui("第三方身份账户") }}</p></div></div><div class="account-shortcuts"><router-link v-for="item in shortcuts" :key="item.key" :to="sectionLink(item.key)"><span class="account-nav-icon" aria-hidden="true"><KoiIcon :name="item.icon" /></span><span><strong>{{ $ui(item.label) }}</strong><small>{{ $ui(item.description) }}</small></span></router-link></div></section>
        <section v-if="session.staff || (commercialEntriesEnabled && (session.developer || session.trustedDeveloper || session.creator))" class="work-panel"><h2>{{ $ui('工作空间') }}</h2><div class="actions"><a v-if="commercialEntriesEnabled && (session.developer || session.trustedDeveloper)" class="primary-button" href="https://dev.consol.pcln.top/">{{ $ui('开发者控制台') }} ↗</a><a v-if="commercialEntriesEnabled && session.creator" class="primary-button" href="https://creator.consol.pcln.top/">{{ $ui('创作者控制台') }} ↗</a><a v-if="session.staff" class="secondary-button" href="https://manage.pcln.top/">{{ $ui('网站管理') }} ↗</a></div></section>
        <AccountProgress :progression="progression" :busy="levelBusy" :error="levelError" @refresh="loadProgression" @select="selectDisplay" />
      </template>

      <template v-else-if="section === 'linked'">
        <section class="work-panel">
          <h2>Minecraft</h2>
          <p>{{ $ui("单独授权 Xbox / Minecraft 权限，同步游戏拥有状况与档案。所选游戏账户独立关联到当前 Nexa 账户。") }}</p>
          <p v-if="!identities && !error" role="status">{{ $ui('正在读取…') }}</p>
          <template v-else-if="bound('microsoft')">
          <p v-if="minecraftLoading" role="status">{{ $ui("正在读取游戏档案…") }}</p>
          <p v-else>{{ minecraftText }}</p>
          <p v-if="minecraftError" class="form-error" role="alert">{{ $ui(minecraftError) }}</p>
          <p v-if="minecraftMessage" class="form-success" role="status">{{ $ui(minecraftMessage) }}</p>
          <div class="actions"><button class="secondary-button" :disabled="busy || minecraftLoading || testMode" @click="authorizeMinecraft">{{ $ui("授权 Minecraft") }}</button><button v-if="minecraft?.xboxAuthorized || minecraft?.checkedAt" class="danger-button" :disabled="busy || minecraftLoading || testMode" @click="revokeMinecraftAuthorization">{{ $ui("撤销游戏授权") }}</button></div>
          </template>
          <template v-else><p>{{ $ui('先在“登录与安全”中关联 Microsoft 账户，再授权 Minecraft。') }}</p><router-link class="secondary-button" :to="sectionLink('security')">{{ $ui('前往登录与安全') }}</router-link></template>
        </section>
        <section class="work-panel"><h2>{{ $ui("社区与赞助账户") }}</h2><div v-for="connection in connections" :key="connection.provider" class="identity-row"><div class="meta"><h3>{{ $ui(connection.label) }}</h3><small v-if="connection.account">{{ connection.account.name || connection.account.subject }} {{ $ui("· 已绑定") }}</small><small v-else>{{ connection.configured ? $ui("尚未绑定") : $ui("暂未开放") }}</small></div><button v-if="!connection.account" class="secondary-button" :disabled="busy || !connection.configured || testMode" @click="bindConnection(connection.provider)">{{ $ui("绑定") }}</button><button v-else class="danger-button" :disabled="busy" @click="removeConnection(connection.provider)">{{ $ui("解除绑定") }}</button></div><p v-if="connectionError" class="form-error" role="alert">{{ $ui(connectionError) }}</p><p v-if="connectionMessage" class="form-success" role="status">{{ $ui(connectionMessage) }}</p></section>
      </template>

      <template v-else-if="section === 'security'">
        <section class="work-panel"><h2>{{ $ui('登录账号') }}</h2><p>{{ $ui("GitHub、Google 和 Microsoft 用于登录 Nexa；至少保留一个登录方式。") }}</p><div v-for="p in providers" :key="p.id" class="identity-row"><span class="identity-icon" aria-hidden="true" v-html="PROVIDER_SVG[p.id]"></span><div class="meta"><h3>{{ p.name }}</h3><small v-if="bound(p.id)">{{ identityMail(p.id) }} {{ $ui("· 已关联") }}</small><small v-else>{{ $ui("尚未关联") }}</small></div><button v-if="!bound(p.id)" class="secondary-button" :disabled="busy" @click="bind(p.id)">{{ $ui("关联") }} {{ p.name }}</button><button v-else-if="identities && identities.length > 1" class="danger-button" :disabled="busy" @click="unbind(p.id)">{{ $ui("解除关联") }}</button><span v-else class="status-pill">{{ $ui("唯一登录方式") }}</span></div></section>
        <section class="work-panel">
          <h2>{{ $ui('密码与会话') }}</h2>
          <div class="profile-row"><span>{{ $ui("登录方式") }}</span><strong>{{ factors?.passwordSet ? $ui("第三方 OAuth + 用户 ID 密码（强制两步验证）") : $ui("第三方 OAuth（GitHub / Google / Microsoft）") }}</strong></div>
          <div class="profile-row"><span>{{ $ui("登录密码") }}</span><strong>{{ factors ? (factors.passwordSet ? $ui("已设置") : $ui("未设置")) : $ui("正在读取…") }}</strong><button v-if="!testMode && factors" class="secondary-button row-action" :disabled="pwDialog.busy" @click="openPasswordDialog">{{ factors.passwordSet ? $ui("修改密码") : $ui("设置密码") }}</button></div>
          <div class="profile-row"><span>{{ $ui("会话有效期") }}</span><strong>{{ $ui("24 小时") }}</strong></div>
          
          <p v-if="securityMsg" class="form-success" role="status">{{ $ui(securityMsg) }}</p>
          
          <button class="danger-button" :disabled="busy" @click="logout">{{ $ui("退出所有设备") }}</button>
        </section>
        <p v-if="testMode" class="test-mode-note">{{ $ui("前端测试账户不连接真实认证服务。") }}</p>
        <section v-else class="work-panel">
          <div class="section-heading"><div><h2>{{ $ui("两步验证（2FA）") }}</h2></div><button class="secondary-button" :disabled="factorsLoading" @click="refreshFactors">{{ $ui("刷新") }}</button></div>
          <p>{{ $ui("优先级：") }}<strong>{{ $ui("Passkey › 验证器应用 › 恢复码") }}</strong>{{ $ui("。") }}</p>
          <p v-if="factorsLoading && !factors">{{ $ui("正在读取…") }}</p>
          <template v-else-if="factors">
            <h3 class="factor-title">{{ $ui("Passkey（") }}{{ factors.passkeys.length }}/10{{ $ui("）") }}</h3>
            <p v-if="!factors.passkeys.length" class="factor-empty">{{ $ui("推荐：指纹 / 面容 / 设备 PIN，无需记码。") }}</p>
            <div v-for="pk in factors.passkeys" :key="pk.credentialId" class="identity-row"><span class="identity-icon" aria-hidden="true"><KoiIcon name="key-square" /></span><div class="meta"><h3>{{ pk.name || $ui("未命名 passkey") }}</h3><small>{{ $ui("注册于") }} {{ new Date(pk.createdAt).toLocaleString($locale) }}{{ pk.lastUsedAt ? $ui(" · 最近使用 {0}", [new Date(pk.lastUsedAt).toLocaleString($locale)]) : '' }}</small></div><button class="danger-button" :disabled="mfaBusy" @click="removePasskey(pk.credentialId, pk.name)">{{ $ui("移除") }}</button></div>
            <div class="actions"><button class="primary-button" :disabled="mfaBusy || passkeyDialog.busy || factors.passkeys.length >= 10" @click="openPasskeyDialog">{{ $ui("添加 passkey") }}</button></div>
            <h3 class="factor-title">{{ $ui("验证器应用（TOTP ·") }} {{ confirmedTotpCount }}/10）</h3>
            <p v-if="!factors.totp.length" class="factor-empty">{{ $ui("用 Authenticator 应用生成 6 位动态码，可注册多台设备。") }}</p>
            <div v-for="device in factors.totp.filter(t => t.confirmed)" :key="device.id" class="identity-row"><span class="identity-icon" aria-hidden="true"><KoiIcon name="timer" /></span><div class="meta"><h3>{{ device.name || $ui("未命名验证器") }}</h3><small>{{ $ui("启用于") }} {{ device.confirmedAt ? new Date(device.confirmedAt).toLocaleString($locale) : '—' }}</small></div><button class="danger-button" :disabled="mfaBusy" @click="removeTotp(device.id, device.name)">{{ $ui("停用") }}</button></div>
            <p v-if="factors.totp.some(t => !t.confirmed)" class="factor-empty">{{ $ui("存在未确认的注册（15 分钟后自动清理），可重新发起。") }}</p>
            <div class="actions"><button class="secondary-button" :disabled="mfaBusy || totpDialog.busy || factors.totp.length >= 10" @click="startTotp">{{ $ui("添加验证器应用") }}</button></div>
            <h3 class="factor-title">{{ $ui("恢复码（剩余") }} {{ factors.recovery.count }}）</h3>
            <p class="factor-empty">{{ $ui("应急登录用，一次性；重新生成作废旧码。") }}</p>
            <div class="actions"><button class="secondary-button" :disabled="mfaBusy || (!confirmedTotpCount && !factors.passkeys.length)" @click="generateRecovery">{{ $ui("生成 10 个恢复码") }}</button><button v-if="factors.recovery.count" class="secondary-button" :disabled="mfaBusy" @click="revealRecovery">{{ $ui("查看 / 打印") }}</button></div>
            <p v-if="mfaError" class="form-error" role="alert">{{ $ui(mfaError) }}</p>
            <p v-if="mfaMsg" class="form-success" role="status">{{ $ui(mfaMsg) }}</p>
          </template>
        </section>
      </template>

      <template v-else-if="section === 'privacy'">
        <section class="work-panel"><h2>{{ $ui("政策确认记录") }}</h2><template v-if="policies.length"><div v-for="p in policies" :key="p.kind" class="profile-row"><span>{{ p.kind === 'terms' ? $ui("服务条款") : $ui("隐私政策") }} v{{ p.version }}</span><strong>{{ p.acceptedAt ? `${p.kind === 'privacy' ? $ui("已知悉") : $ui("已接受")} · ${new Date(p.acceptedAt).toLocaleString($locale)}` : (p.kind === 'privacy' ? $ui("未记录知悉") : $ui("未接受")) }}</strong></div><p class="legal-hashes">{{ $ui("文档哈希（SHA-256）：") }}{{ policies.map(p => `${p.kind}:${p.contentHash.slice(0, 16)}…`).join('　') }}</p></template><p v-else>{{ $ui("正在读取…") }}</p><p>{{ $ui("历史版本见") }} <router-link to="/legal">{{ $ui("法律文档索引") }}</router-link>{{ $ui("。") }}</p></section>
        <section class="work-panel"><h2>{{ $ui("数据导出") }}</h2><p>{{ $ui("导出账户资料、关联身份、会话状态、政策接受与隐私请求记录（JSON，不含凭据与哈希）。") }}</p><button class="primary-button" :disabled="busy" @click="exportData">{{ $ui("下载我的数据") }}</button></section>
        <section class="work-panel"><h2>{{ $ui("隐私请求") }}</h2><p>{{ $ui("根据《隐私政策》第 11 条，你可以在此提交查阅、更正、删除、可携带、限制或异议请求，我们会通过 privacy@pcln.top 处理。") }}</p><label class="privacy-select">{{ $ui("请求类型") }}<select v-model="privacyType"><option value="access">{{ $ui("查阅 / 复制") }}</option><option value="correction">{{ $ui("更正 / 补充") }}</option><option value="portability">{{ $ui("数据可携带副本") }}</option><option value="objection">{{ $ui("限制或异议") }}</option><option value="other">{{ $ui("其他") }}</option></select></label><button class="secondary-button" :disabled="busy" @click="submitPrivacy">{{ $ui("提交请求") }}</button><div v-if="privacyList.length" class="privacy-list"><div v-for="r in privacyList" :key="r.id" class="profile-row"><span>{{ $ui(privacyLabel(r.type)) }} · {{ new Date(r.createdAt).toLocaleDateString($locale) }}</span><span class="status-pill">{{ $ui(privacyState(r.state)) }}</span></div></div></section>
        <section class="work-panel account-deletion-entry"><h2>{{ $ui('注销账户') }}</h2><p>{{ $ui('查看注销流程、7 天冷静期和账户数据的处理说明。') }}</p><router-link class="secondary-button" :to="sectionLink('delete')">{{ $ui('查看注销选项') }}</router-link></section>
      </template>

      <template v-else-if="section === 'delete'">
        <router-link class="account-back-link" :to="sectionLink('privacy')">{{ $ui('返回隐私与数据') }}</router-link>
        <section class="work-panel"><h2>{{ $ui("删除账户") }}</h2><template v-if="deletion && deletion.state === 'pending'"><span class="status-pill">{{ $ui("注销已申请") }}</span><p>{{ $ui("注销将于") }} <strong>{{ new Date(deletion.executeAfter || 0).toLocaleString($locale) }}</strong> {{ $ui("生效（7 天冷静期）。在此之前登录并撤销，即可取消注销。") }}</p><button class="danger-button" :disabled="busy" @click="cancelDeletion">{{ $ui("撤销注销申请") }}</button></template><template v-else-if="deletion && deletion.state === 'finalized'"><span class="status-pill">{{ $ui("已注销") }}</span><p>{{ $ui("该账户已完成注销，个人资料已删除或匿名化。此页面仅为记录。") }}</p></template><template v-else><p>{{ $ui("注销申请设有") }} <strong>{{ $ui("7 天冷静期") }}</strong>{{ $ui("。生效后将撤销全部会话、解绑第三方身份、删除或匿名化账户资料；依法需要保留的记录将与普通账户分离受限保存。与组织或发布资源相关的关系将转移至不可登录的系统保管主体，资源立即下架。") }}</p><DeletionFinanceConfirmation :account-id="session.id" :required="Boolean(session.creator || session.developer || session.trustedDeveloper)" @change="deletionFinance = $event" /><label class="delete-confirm">{{ $ui("输入账户名") }} <strong>{{ session.name }}</strong> {{ $ui("以确认") }}<input v-model="deleteConfirm" :placeholder="session.name" /></label><p v-if="deleteError" class="form-error" role="alert">{{ $ui(deleteError) }}</p><button class="danger-button" :disabled="busy || deleteConfirm !== session.name || !deletionFinance.ready" @click="requestDeletion">{{ $ui("申请删除账户") }}</button></template></section>
      </template>

      <template v-else-if="section === 'tickets'">
        <section class="work-panel"><div class="section-heading"><div><h2>{{ $ui("支持工单") }}</h2></div><button class="secondary-button" :disabled="busy" @click="loadTickets">{{ $ui("刷新") }}</button></div><div class="category-tabs"><button :class="{active: !showResolved}" @click="showResolved = false">{{ $ui("待处理") }}</button><button :class="{active: showResolved}" @click="showResolved = true">{{ $ui("已解决") }}</button></div><div v-if="ticketsLoaded && !visibleTickets.length" class="empty-state"><h3>{{ showResolved ? $ui("还没有已解决的请求") : $ui("暂无待办") }}</h3></div><article v-for="ticket in visibleTickets" :key="ticket.id" class="ticket-row"><div><small>{{ new Date(ticket.created_at).toLocaleString($locale) }}</small><h3>{{ ticket.subject }}</h3><p>{{ ticket.body }}</p></div><span class="status-pill">{{ ticket.status === 'open' ? $ui("待处理") : $ui("已解决") }}</span></article><div class="pagination" v-if="total > 50"><button class="secondary-button" :disabled="offset === 0 || busy" @click="offset -= 50; loadTickets()">{{ $ui("上一页") }}</button><span>{{ offset + 1 }}–{{ Math.min(offset + 50, total) }} / {{ total }}</span><button class="secondary-button" :disabled="offset + 50 >= total || busy" @click="offset += 50; loadTickets()">{{ $ui("下一页") }}</button></div></section>
        <form class="work-panel support-form" @submit.prevent="submit"><h2>{{ $ui("新建工单") }}</h2><label>{{ $ui("标题") }}<input v-model="subject" required maxlength="120" /></label><label>{{ $ui("详细说明") }}<textarea v-model="body" required maxlength="4000" rows="4" /></label><button class="primary-button" :disabled="busy">{{ $ui("提交") }}</button><span v-if="message" class="form-success" role="status">{{ $ui(message) }}</span></form>
      </template>

      <template v-else-if="section === 'profile'">
        <section class="work-panel">
          <h2>{{ $ui('个人资料') }}</h2>
          <div class="profile-row"><span>{{ $ui("账户名") }}</span><strong>{{ session.name }}</strong><button v-if="!testMode" class="secondary-button row-action" :disabled="nameDialog.busy" @click="openNameDialog">{{ $ui("修改") }}</button></div>
          <div class="profile-row"><span>{{ $ui("用户 ID") }}</span><strong>{{ session.handle ? '@' + session.handle : $ui("未设置") }}</strong><button v-if="!testMode" class="secondary-button row-action" :disabled="handleDialog.busy" @click="openHandleDialog">{{ session.handle ? $ui("修改") : $ui("设置") }}</button></div>
          <div class="profile-row"><span>{{ $ui("邮箱") }}</span><strong>{{ session.email || $ui("未提供") }}</strong></div>
          <div class="profile-row"><span>{{ $ui("账户 ID") }}</span><strong>{{ session.id }}</strong></div>
          <EmailBinding :disabled="testMode" @bound="refreshRoles" />
          <p v-if="profileMsg" class="form-success" role="status">{{ $ui(profileMsg) }}</p>
        </section>
        <p v-if="testMode" class="test-mode-note">{{ $ui("前端测试账户不连接真实认证服务。") }}</p>
      </template>

      <template v-else-if="section === 'wallet'">
        <section class="work-panel">
          <h2>{{ $ui('钱包与订阅') }}</h2>
          <div v-if="commercialEntriesEnabled" class="billing-toggle wallet-options" role="group" :aria-label="$ui('钱包选项')">
            <button type="button" :class="{ active: walletView === 'subscription' }" :aria-pressed="walletView === 'subscription'" @click="walletView = 'subscription'">{{ $ui('订阅服务') }}</button>
            <button type="button" :class="{ active: walletView === 'tokens' }" :aria-pressed="walletView === 'tokens'" @click="walletView = 'tokens'">{{ $ui('N代币') }}</button>
          </div>
          <template v-if="!commercialEntriesEnabled || walletView === 'subscription'">
            <div class="profile-row"><span>{{ $ui('当前会员等级') }}</span><strong>{{ $ui(entitlements?.membership.name || (portalError ? '读取失败' : '正在读取…')) }}</strong></div>
            <div v-if="entitlements?.cloudPlus" class="profile-row"><span>{{ $ui('订阅状态') }}</span><strong>{{ entitlements.membership.status === 'trialing' ? $ui('试用中') : $ui('已激活') }}{{ entitlements.membership.billingCycle === 'year' ? $ui(' · 年付') : entitlements.membership.billingCycle === 'month' ? $ui(' · 月付') : '' }}</strong></div>
            <p v-if="entitlements?.subscriptions.some(s => s.scheduled_change_action)" class="hint">{{ $ui('订阅变更将在当前计费周期结束时生效。') }}</p>
            <div class="actions"><router-link v-if="commercialEntriesEnabled" class="primary-button" to="/pricing">{{ $ui('查看套餐与价格') }}</router-link><button class="secondary-button" :disabled="busy || !billingAvailability?.portalEnabled" @click="openPortal()">{{ $ui('管理订阅') }}</button></div>
            <p v-if="portalError" class="form-error" role="alert">{{ $ui(portalError) }}</p>
            <p v-if="billingAvailability?.portalEnabled" class="login-fine">{{ $ui('支付方式、取消与发票在 Waffo 客户门户管理。') }}<router-link to="/legal/refunds">{{ $ui('退款政策') }}</router-link></p>
            <p v-else-if="billingAvailability?.portalEnabled === false" class="login-fine">{{ $ui('当前账户尚无可管理的 Waffo 订阅。') }}<router-link to="/legal/refunds">{{ $ui('退款政策') }}</router-link></p>
          </template>
          <StoreWallet v-else />
        </section>
      </template>

      <template v-else-if="section === 'creator'">
        <PublisherContentSummary v-if="session.creator" kind="theme" />
        <section v-else class="work-panel">
          <div class="section-heading"><h2>{{ $ui('创作者控制台') }}</h2></div>
          <p>{{ $ui('完成注册并接受服务条款后，即可申请创作者资格。提交申请后自动开通，无需等待人工审核。') }}</p>
          <button class="primary-button" :disabled="creatorBusy || testMode" @click="applyCreator">{{ $ui(creatorBusy ? '正在开通…' : '申请并开通创作者资格') }}</button>
          <p v-if="creatorError" class="form-error" role="alert">{{ $ui(creatorError) }}</p>
          <p v-if="testMode" class="test-mode-note">{{ $ui('前端测试账户不连接真实认证服务。') }}</p>
        </section>
      </template>

      <template v-else-if="section === 'developer'">
        <PublisherContentSummary v-if="commercialEntriesEnabled && (session.developer || session.trustedDeveloper)" kind="plugin">
          <DeveloperApplication v-if="!session.trustedDeveloper" key="trusted" kind="trusted_developer" embedded :initial-error="statusMessage(route.query.oauth_error)" @granted="refreshRoles" />
        </PublisherContentSummary>
        <DeveloperApplication v-else-if="!session.trustedDeveloper" :key="session.developer ? 'trusted' : 'developer'" :kind="session.developer ? 'trusted_developer' : 'developer'" :initial-error="statusMessage(route.query.oauth_error)" @granted="refreshRoles" />
      </template>

      <template v-else-if="section === 'website'">
        <template v-if="session.staff">
          <section class="work-panel">
            <div class="section-heading"><div><span class="status-pill">{{ $ui("已具备资格") }}</span><h2>{{ $ui("网站后台管理") }}</h2></div>
              <div class="actions"><a class="primary-button" href="https://manage.pcln.top/" target="_blank" rel="noreferrer">{{ $ui("进入后台 ↗") }}</a><button class="secondary-button" :disabled="summaryLoading" @click="loadSummary">{{ $ui("刷新摘要") }}</button></div></div>
            <p>{{ $ui("完整控制台位于独立后台") }} <strong>manage.pcln.top</strong>{{ $ui("，提供用户、资源、工单、资格审批和操作审计。") }}{{ testMode ? $ui("（测试账户为模拟数据）") : '' }}</p>
          </section>
          <section class="work-panel">
            <div class="section-heading"><div><h2>{{ $ui("遥测摘要") }}</h2></div><span class="status-pill">{{ $ui("最近 7 天") }}</span></div>
            <p v-if="summaryLoading && !summary" class="summary-note" role="status">{{ $ui("正在读取摘要…") }}</p>
            <p v-else-if="summaryError" class="form-error" role="alert">{{ $ui(summaryError) }}</p>
            <template v-else-if="summary">
              <div class="summary-grid">
                <div class="summary-cell"><b>{{ summary.starts.toLocaleString($locale) }}</b><span>{{ $ui("启动器启动") }}</span></div>
                <div class="summary-cell"><b>{{ summary.gameStarts.toLocaleString($locale) }}</b><span>{{ $ui("游戏启动") }}</span></div>
                <div class="summary-cell"><b>{{ summary.sessions.toLocaleString($locale) }}</b><span>{{ $ui("诊断会话") }}</span></div>
                <div class="summary-cell"><b>{{ summary.errors.toLocaleString($locale) }}</b><span>{{ $ui("错误样本") }}</span></div>
              </div>
              <div class="summary-cols">
                <div class="summary-block"><h3>{{ $ui("活跃版本") }}</h3>
                  <div v-for="v in summary.versions" :key="v.version" class="summary-line"><span>{{ v.version }}</span><div class="track"><i :style="{ width: barWidth(v.count, summary.versionMax) }" /></div><b>{{ v.count.toLocaleString($locale) }}</b></div>
                </div>
                <div class="summary-block"><h3>{{ $ui("平台分布") }}</h3>
                  <div v-for="p in summary.platforms" :key="p.os" class="summary-line"><span>{{ $ui(platformLabel(p.os)) }}</span><div class="track"><i :style="{ width: barWidth(p.count, summary.platformTotal) }" /></div><b>{{ Math.round(p.count / summary.platformTotal * 100) }}%</b></div>
                </div>
              </div>
              <p class="summary-note">{{ $ui("数据生成于") }} {{ new Date(summary.generatedAt).toLocaleString($locale) }}{{ $ui("。") }}</p>
            </template>
          </section>
        </template>
        <section v-else class="work-panel"><h2>{{ $ui("申请网站管理员") }}</h2><p>{{ $ui("网站管理员负责处理支持工单、运营待办与平台诊断。申请通道即将开放，届时可直接在此提交申请。") }}</p><button class="primary-button" disabled>{{ $ui("申请入口即将开放") }}</button></section>
      </template>
    </div>

    <!-- ===== 二级模态框：所有修改类操作统一入口 ===== -->
    <BilibiliBinding v-model="bilibiliBindingOpen" :account-label="session.handle || session.name" @linked="bilibiliLinked" />
    <PasswordConfirmDialog v-model="pwDialog.visible" :mode="pwDialog.mode" :title="pwDialog.title" :description="pwDialog.description" :busy="pwDialog.busy" :error="pwDialog.error" @confirm="onPasswordConfirm" />

    <FormDialog v-model="nameDialog.visible" :title="$ui('修改用户名')" :description="$ui('1–60 个字符。')" :busy="nameDialog.busy" :error="nameDialog.error" :confirm-label="$ui('保存用户名')" :can-confirm="Boolean(nameInput)" @confirm="saveName">
      <label class="dialog-field">{{ $ui("用户名") }}<input v-model.trim="nameInput" minlength="1" maxlength="60" required /></label>
    </FormDialog>

    <FormDialog v-model="handleDialog.visible" :title="session.handle ? $ui('修改用户 ID') : $ui('设置用户 ID')" :description="$ui('6–20 位，字母开头，可含数字 / _ / -；每 30 天限改一次。')" :busy="handleDialog.busy" :error="handleDialog.error" :hint="handleDialog.hint" :confirm-label="session.handle ? $ui('修改用户 ID') : $ui('设置用户 ID')" :can-confirm="handleValid" @confirm="saveHandle">
      <label class="dialog-field">{{ $ui("用户 ID") }}<input v-model.trim="handleInput" minlength="6" maxlength="20" pattern="[A-Za-z][A-Za-z0-9_-]{5,19}" required :placeholder="$ui('例如 player_one')" @blur="checkHandle" /></label>
    </FormDialog>

    <FormDialog v-model="passkeyDialog.visible" :title="$ui('添加 passkey')" :description="$ui('浏览器将弹出系统验证（指纹 / 面容 / PIN）。')" :busy="passkeyDialog.busy" :error="passkeyDialog.error" :busy-label="$ui('等待系统验证…')" :confirm-label="$ui('继续并验证')" @confirm="runAddPasskey">
      <label class="dialog-field">{{ $ui("名称（可留空）") }}<input v-model.trim="passkeyName" maxlength="60" :placeholder="$ui('例如 我的 Windows 电脑')" /></label>
    </FormDialog>

    <FormDialog v-model="totpDialog.visible" :title="$ui('添加验证器应用')" :description="totpEnroll ? $ui('用验证器应用扫码或输入密钥，再填写 6 位动态码。') : $ui('正在生成密钥…')" :busy="totpDialog.busy" :error="totpDialog.error" :confirm-label="$ui('确认并启用')" :can-confirm="Boolean(totpEnroll) && totpCode.length === 6" @confirm="confirmTotp">
      <template v-if="totpEnroll">
        <label class="dialog-field">{{ $ui("设备名称（可留空）") }}<input v-model.trim="totpDeviceName" maxlength="60" :placeholder="$ui('例如 我的手机')" /></label>
        <p class="secret-box"><code>{{ totpEnroll.secret }}</code><button class="secondary-button" type="button" @click="copyText(totpEnroll.secret)">{{ $ui("复制") }}</button></p>
        <p class="login-fine break-all">{{ totpEnroll.otpauthUrl }}</p>
        <span class="seg-label">{{ $ui("6 位动态码") }}</span>
        <SegmentedCode v-model="totpCode" :length="6" charset="digits" :label="$ui('验证器动态码')" :disabled="totpDialog.busy" />
      </template>
    </FormDialog>

    <FormDialog v-model="recoveryDialog.visible" :title="recoveryDialog.title" :description="recoveryDialog.title === '恢复码已生成' ? $ui('一次性使用；建议打印或存入密码管理器。') : $ui('查看操作已记入审计。')" :confirm-label="$ui('我已妥善保存')" @confirm="recoveryDialog.visible = false">
      <p v-if="recoveryMissing" class="login-fine">{{ $ui("有") }} {{ recoveryMissing }} {{ $ui("个旧恢复码不支持在线查看；重新生成一批即可查看全部。") }}</p>
      <div class="recovery-grid"><code v-for="code in recoveryCodes" :key="code">{{ code }}</code></div>
      <div class="actions"><button class="secondary-button" type="button" @click="copyText(recoveryCodes.join('\n'))">{{ $ui("复制全部") }}</button><button class="secondary-button" type="button" @click="printCodes">{{ $ui("打印") }}</button></div>
    </FormDialog>
  </div>
  <p v-else class="empty-state" role="status">{{ $ui("正在前往登录页…") }}</p>
</template>
<script setup lang="ts">
import { commercialEntriesEnabled } from '@/config/commercialAvailability';
import { ui, uiLocale } from '@/languages/localize';
import DeletionFinanceConfirmation from '@/components/DeletionFinanceConfirmation.vue';
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { platform, request, ApiError, isTestSession, SESSION_EVENT, type Session, type Ticket, type LinkedIdentity, type PolicyStatus, type DeletionRequest, type PrivacyRequest, type Entitlements, type MfaFactors, type MinecraftProfile } from '@/api/platform';
import type { AccountProgression, AccountConnection, ConnectionProvider } from '@/api/platform';
import AccountProgress from '@/components/AccountProgress.vue';
import StoreWallet from '@/components/StoreWallet.vue';
import { pluginCenterApi } from '@/api/pluginCenter';
import { createPasskey } from '@/utils/webauthnClient';
import SegmentedCode from '@/components/SegmentedCode.vue';
import KoiIcon from '@/components/KoiIcon.vue';
import FormDialog from '@/components/FormDialog.vue';
import PasswordConfirmDialog from '@/components/PasswordConfirmDialog.vue';
import BilibiliBinding from '@/components/BilibiliBinding.vue';
import DeveloperApplication from '@/components/DeveloperApplication.vue';
import EmailBinding from '@/components/EmailBinding.vue';
import PublisherContentSummary from '@/components/PublisherContentSummary.vue';
import { waffoReadiness, type WaffoReadiness } from '@/utils/waffoCheckout';
const route = useRoute();
const router = useRouter();
function statusMessage(value: unknown): string { return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 200) : ''; }
const session = ref<Session>(), checking = ref(true), busy = ref(false), error = ref(statusMessage(route.query.oauth_error));
const acceptChecked = ref(false);
async function accept(){ busy.value = true; error.value = ''; try { await platform.acceptPolicies(); session.value = { ...session.value!, termsAccepted: 1 }; } catch (e) { error.value = e instanceof ApiError ? e.message : '接受条款失败，请重试。'; } finally { busy.value = false; } }
async function logout(){ busy.value=true; error.value=''; await platform.logout(); session.value=undefined; busy.value=false; }
// 登录表单已独立为 /login 页（也为启动器设备流确认页做准备）。
function gotoLogin() { void router.replace({ path: '/login', query: { return: route.fullPath } }); }

interface AccountNavItem { key: string; label: string; icon: string; staffOnly?: boolean }
const navigationGroups: { label: string; items: AccountNavItem[] }[] = [
  { label: '账户设置', items: [
    { key: 'profile', label: '个人资料', icon: 'personal-card' },
    { key: 'security', label: '登录与安全', icon: 'shield-tick' },
    { key: 'linked', label: '游戏与社区', icon: 'arrow-left-right' },
    { key: 'privacy', label: '隐私与数据', icon: 'lock-circle' }
  ] },
  { label: '服务与支持', items: [
    { key: 'wallet', label: commercialEntriesEnabled ? '钱包与订阅' : '订阅管理', icon: 'card' },
    { key: 'tickets', label: '支持工单', icon: 'conversation-box' }
  ] },
  { label: '创作与开发', items: [
    { key: 'developer', label: '开发者控制台', icon: 'console' },
    { key: 'creator', label: '创作者控制台', icon: 'picture' }
  ] },
  { label: '管理', items: [{ key: 'website', label: '网站管理', icon: 'setting', staffOnly: true }] }
];
const navItems = navigationGroups.flatMap(group => group.items);
const validSections = ['overview', ...navItems.filter(item => commercialEntriesEnabled || item.key !== 'creator').map(item => item.key), 'delete'];
const section = computed(() => typeof route.query.section === 'string' && validSections.includes(route.query.section) ? route.query.section : 'overview');
const selectedSection = computed(() => section.value === 'delete' ? 'privacy' : section.value);
const navGroups = computed(() => navigationGroups.map(group => ({ ...group, items: group.items.filter(item => (commercialEntriesEnabled || item.key !== 'creator') && (!item.staffOnly || session.value?.staff || section.value === item.key)) })).filter(group => group.items.length));
const shortcuts = [
  { key: 'profile', label: '个人资料', icon: 'personal-card', description: '账户名、用户 ID 与邮箱' },
  { key: 'security', label: '登录与安全', icon: 'shield-tick', description: '登录账号、密码与两步验证' },
  { key: 'wallet', label: commercialEntriesEnabled ? '钱包与订阅' : '订阅管理', icon: 'card', description: commercialEntriesEnabled ? '订阅套餐、账单与 N 代币' : '已有订阅与账单' },
  { key: 'tickets', label: '支持工单', icon: 'conversation-box', description: '提交问题与查看处理进度' }
];
function sectionLink(key: string) { return { path: '/account', query: key === 'overview' ? {} : { section: key } }; }
function navigateSection(event: Event) { void router.push(sectionLink((event.target as HTMLSelectElement).value)); }
watch(section, value => {
  if (value === 'overview') void loadProgression();
  if (value === 'tickets' && !ticketsLoaded.value) void loadTickets();
  if (value === 'privacy') { void loadPolicies(); void loadPrivacy(); }
  if (value === 'delete') void loadDeletion();
  if (value === 'wallet') void loadEntitlements();
  if (value === 'linked') { void loadIdentities(); void loadMinecraft(); void loadConnections(); }
  if (value === 'website' && session.value?.staff && !summary.value && !summaryLoading.value) void loadSummary();
  if (value === 'security') { void loadIdentities(); if (session.value && !testMode.value && !factors.value) void refreshFactors(); }
});

// 网站管理：仅保留 7 天遥测摘要；完整控制台属于 manage.pcln.top 独立后台。
interface TelemetrySummary { starts: number; gameStarts: number; sessions: number; errors: number; versions: { version: string; count: number }[]; versionMax: number; platforms: { os: string; count: number }[]; platformTotal: number; generatedAt: string }
const summary = ref<TelemetrySummary | null>(null), summaryLoading = ref(false), summaryError = ref('');
const testMode = computed(() => isTestSession());
const platformLabel = (os: string) => ({ windows: 'Windows', macos: 'macOS', linux: 'Linux' }[os] ?? os);
const barWidth = (count: number, max: number) => max > 0 ? `${Math.max(2, Math.round(count / max * 100))}%` : '0%';
async function loadSummary() {
  summaryLoading.value = true; summaryError.value = '';
  try {
    const [tele, diag] = await Promise.all([pluginCenterApi.launcherTelemetry(7), pluginCenterApi.launcherDiagnostics(7)]);
    const total = (event: string) => tele.daily.filter(row => row.event === event).reduce((n, row) => n + row.count, 0);
    const platformTotals = new Map<string, number>();
    for (const row of tele.platforms) platformTotals.set(row.os, (platformTotals.get(row.os) ?? 0) + row.count);
    const versions = tele.versions.slice(0, 4);
    summary.value = {
      starts: total('app.started'), gameStarts: total('game.started'),
      sessions: diag.sessions,
      errors: diag.errors.reduce((n, row) => n + row.count, 0),
      versions, versionMax: Math.max(1, ...versions.map(v => v.count)),
      platforms: [...platformTotals].map(([os, count]) => ({ os, count })).sort((a, b) => b.count - a.count),
      platformTotal: Math.max(1, [...platformTotals.values()].reduce((n, c) => n + c, 0)),
      generatedAt: tele.generatedAt
    };
  } catch { summaryError.value = '暂时无法读取遥测摘要，请稍后重试。'; }
  finally { summaryLoading.value = false; }
}

const providers = [
  { id: 'github', name: 'GitHub' },
  { id: 'google', name: 'Google' },
  { id: 'microsoft', name: 'Microsoft' }
] as const;
// 品牌官方标识(与登录按钮同款内联 SVG),用于关联账号列表。
const PROVIDER_SVG: Record<string, string> = {
  github: '<svg viewBox="0 0 16 16" width="18" height="18"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>',
  google: '<svg viewBox="0 0 48 48" width="17" height="17"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>',
  microsoft: '<svg viewBox="0 0 23 23" width="16" height="16"><rect x="1" y="1" width="10" height="10" fill="#f25022"/><rect x="12" y="1" width="10" height="10" fill="#7fba00"/><rect x="1" y="12" width="10" height="10" fill="#00a4ef"/><rect x="12" y="12" width="10" height="10" fill="#ffb900"/></svg>'
};
const identities = ref<LinkedIdentity[]>();
const bound = (id: LinkedIdentity['provider']) => Boolean(identities.value?.some(i => i.provider === id));
const identityMail = (id: LinkedIdentity['provider']) => identities.value?.find(i => i.provider === id)?.email || ui('已关联');
async function loadIdentities(){ try { identities.value = (await platform.identities()).identities; } catch (e) { error.value = e instanceof Error ? e.message : '暂时无法读取已关联的账号。'; } }
// 网站登录身份与游戏授权分开；读取的游戏档案来自当前 Nexa 账户的独立授权。
const minecraft = ref<MinecraftProfile | null>(null);
const minecraftLoading = ref(false), minecraftError = ref(statusMessage(route.query.minecraft_error));
const minecraftMessage = ref(!minecraftError.value && typeof route.query.minecraft_success === 'string' ? 'Minecraft 授权成功' : '');
const minecraftText = computed(() => {
  const m = minecraft.value;
  if (!m) return ui("尚未读取游戏档案");
  if (!m.xboxAuthorized) return m.checkedAt ? ui("需要重新授权 Minecraft") : ui("尚未授权 Minecraft");
  if (m.owned === 1) return ui("Minecraft 已拥有{0}{1}", [m.profileName ? ` · ${m.profileName}` : '', m.profileId ? ` · ${m.profileId.slice(0, 8)}…` : '']);
  if (m.owned === 0) return ui("Minecraft 未拥有");
  return m.error ? ui("Minecraft 核查未完成（{0}）", [statusMessage(m.error)]) : m.checkedAt ? ui("Minecraft 尚未核查") : ui("尚未授权 Minecraft");
});
async function loadMinecraft(){ minecraftLoading.value = true; try { minecraft.value = await platform.minecraftProfile(); } catch (e) { minecraft.value = null; minecraftError.value = e instanceof ApiError ? e.message : '暂时无法读取 Minecraft 档案，请稍后重试。'; } finally { minecraftLoading.value = false; } }
async function authorizeMinecraft(){ busy.value = true; minecraftError.value = ''; minecraftMessage.value = ''; try { await platform.authorizeMinecraft(); } catch (e) { minecraftError.value = e instanceof ApiError ? e.message : '无法开始 Minecraft 授权，请稍后重试。'; } finally { busy.value = false; } }
async function revokeMinecraftAuthorization(){ busy.value = true; minecraftError.value = ''; minecraftMessage.value = ''; try { await platform.revokeMinecraftAuthorization(); minecraftMessage.value = 'Minecraft 授权已撤销'; await loadMinecraft(); } catch (e) { minecraftError.value = e instanceof ApiError ? e.message : '撤销 Minecraft 授权失败，请稍后重试。'; } finally { busy.value = false; } }
async function bind(id: LinkedIdentity['provider']){ busy.value = true; platform.oauthStart(id, '/account?section=security', 'link'); }
async function unbind(id: LinkedIdentity['provider']){ busy.value = true; error.value = ''; try { await platform.unbind(id); await Promise.all([loadIdentities(), loadProgression()]); if (id === 'microsoft') { minecraft.value = null; minecraftError.value = ''; minecraftMessage.value = ''; } } catch (e) { error.value = e instanceof ApiError ? e.message : '解绑失败，请重试。'; } finally { busy.value = false; } }

const policies = ref<PolicyStatus[]>([]);
async function loadPolicies(){ try { policies.value = (await platform.policiesStatus()).policies; } catch (e) { error.value = e instanceof ApiError ? e.message : '暂时无法读取政策状态'; } }
const privacyType = ref('access'), privacyList = ref<PrivacyRequest[]>([]);
const privacyLabel = (type: string) => ({ access: '查阅 / 复制', correction: '更正 / 补充', deletion: '删除', portability: '数据可携带', objection: '限制或异议', other: '其他' }[type] || type);
const privacyState = (state: string) => ({ received: '已收到', verified: '已验证', processing: '处理中', completed: '已完成', rejected: '已拒绝' }[state] || state);
async function loadPrivacy(){ try { privacyList.value = (await platform.privacyRequests()).requests; } catch { /* 忽略 */ } }
async function submitPrivacy(){ busy.value = true; error.value = ''; try { await platform.createPrivacyRequest(privacyType.value); await loadPrivacy(); } catch (e) { error.value = e instanceof ApiError ? e.message : '提交失败，请重试。'; } finally { busy.value = false; } }
async function exportData(){ busy.value = true; try { const data = await platform.exportData(); const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = `nexa-account-export-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url); } catch (e) { error.value = e instanceof ApiError ? e.message : '导出失败，请重试。'; } finally { busy.value = false; } }

const deletionFinance=ref<{ready:boolean;token?:string;confirmed:boolean}>({ready:false,confirmed:false});
const deletion = ref<DeletionRequest | null>(), deleteConfirm = ref(''), deleteError = ref('');
const entitlements = ref<Entitlements | null>(), portalError = ref('');
const billingAvailability = ref<WaffoReadiness>(), billingLoading = ref(false);
let billingGeneration = 0;
const walletView = ref<'subscription' | 'tokens'>('subscription');
async function loadEntitlements(){ const step = ++billingGeneration; portalError.value = ''; entitlements.value = null; billingAvailability.value = undefined; billingLoading.value = true; try { const [membership, availability] = await Promise.all([platform.entitlements(), request<unknown>('/billing/waffo/status').then(waffoReadiness).catch(() => undefined)]); if (step !== billingGeneration) return; entitlements.value = membership; billingAvailability.value = availability; if (typeof availability?.portalEnabled !== 'boolean') portalError.value = '暂时无法读取订阅状态。'; } catch { if (step === billingGeneration) portalError.value = '暂时无法读取订阅状态。'; } finally { if (step === billingGeneration) billingLoading.value = false; } }
async function openPortal(){ if (busy.value || !billingAvailability.value?.portalEnabled) return; busy.value = true; portalError.value = ''; try { await platform.billingPortal(); } catch { portalError.value = '暂时无法打开订阅管理，请稍后重试。'; } finally { busy.value = false; } }
const progression = ref<AccountProgression>(), levelBusy = ref(false), levelError = ref('');
async function loadProgression(){ levelBusy.value = true; levelError.value = ''; try { progression.value = await platform.accountProgression(); } catch (e) { levelError.value = e instanceof ApiError ? e.message : '暂时无法读取等级与经验'; } finally { levelBusy.value = false; } }
async function refreshRoles(){ session.value=await platform.refreshSession(); await loadProgression(); }
const creatorBusy=ref(false),creatorError=ref('');
async function applyCreator(){if(creatorBusy.value)return;creatorBusy.value=true;creatorError.value='';try{await platform.applyCreator();await refreshRoles();}catch(e){creatorError.value=e instanceof Error?e.message:'创作者申请失败，请重试';}finally{creatorBusy.value=false;}}
async function selectDisplay(badgeId: string | null){ levelBusy.value = true; levelError.value = ''; try { progression.value = await platform.selectLevelDisplay(badgeId); } catch (e) { levelError.value = e instanceof ApiError ? e.message : '更换等级展示失败'; } finally { levelBusy.value = false; } }
const connections = ref<AccountConnection[]>([]), connectionError = ref(String(route.query.connection_error || '').slice(0, 200)), connectionMessage = ref(route.query.connection_success ? '绑定成功' : '');
async function loadConnections(){ try { connections.value = (await platform.connections()).connections; } catch (e) { connectionError.value = e instanceof ApiError ? e.message : '读取社区账户失败'; } }
const bilibiliBindingOpen = ref(false);
async function bilibiliLinked(){ connectionMessage.value = 'B站账户已通过签名核验并绑定。'; await Promise.all([loadConnections(), loadProgression()]); }
async function bindConnection(provider: ConnectionProvider){ if (provider === 'bilibili') { bilibiliBindingOpen.value = true; return; } busy.value = true; connectionError.value = ''; try { await platform.authorizeConnection(provider); } catch(e) { connectionError.value = e instanceof ApiError ? e.message : '无法开始授权'; } finally { busy.value = false; } }
async function removeConnection(provider: ConnectionProvider){ busy.value = true; connectionError.value = ''; try { await platform.unlinkConnection(provider); await Promise.all([loadConnections(), loadProgression()]); } catch(e) { connectionError.value = e instanceof ApiError ? e.message : '解除绑定失败'; } finally { busy.value = false; } }
async function loadDeletion(){ try { deletion.value = (await platform.deletionStatus()).request; } catch { /* 忽略 */ } }
async function requestDeletion(){ if (!deletionFinance.value.ready) return; busy.value = true; deleteError.value = ''; try { deletion.value = (await platform.requestDeletion(deletionFinance.value.token ? { publisherForfeitToken: deletionFinance.value.token, publisherForfeitConfirmed: deletionFinance.value.confirmed } : undefined)).request; deleteConfirm.value = ''; } catch (e) { deleteError.value = e instanceof ApiError ? e.message : '申请失败，请重试。'; } finally { busy.value = false; } }
async function cancelDeletion(){ busy.value = true; deleteError.value = ''; try { await platform.cancelDeletion(); deletion.value = null; } catch (e) { deleteError.value = e instanceof ApiError ? e.message : '撤销失败，请重试。'; } finally { busy.value = false; } }

const tickets = ref<Ticket[]>([]), ticketsLoaded = ref(false), showResolved = ref(false), subject = ref(''), body = ref(''), message = ref('');
const offset = ref(0), total = ref(0);
const visibleTickets = computed(() => tickets.value.filter(t => showResolved.value ? t.status === 'resolved' : t.status === 'open'));
async function loadTickets(){ busy.value = true; error.value = ''; try { const result = await platform.tickets('console', offset.value); tickets.value = result.data; total.value = result.pagination.total; ticketsLoaded.value = true; } catch (e) { error.value = e instanceof Error ? e.message : '操作失败，请重试。'; } finally { busy.value = false; } }
async function submit(){ busy.value = true; error.value = ''; message.value = ''; try { await platform.createTicket(subject.value, body.value); subject.value = ''; body.value = ''; message.value = '请求已提交。'; showResolved.value = false; await loadTickets(); } catch (e) { error.value = e instanceof Error ? e.message : '操作失败，请重试。'; } finally { busy.value = false; } }

// ---- 统一密码验证框架：所有需要密码的操作都经由同一个对话框 ----
const pwDialog = reactive({ visible: false, mode: 'reauth' as 'reauth' | 'set' | 'change', title: '', description: '', busy: false, error: '' });
let pendingPasswordAction: ((payload: { password?: string; newPassword?: string }) => Promise<void>) | null = null;
function openPwDialog(mode: 'reauth' | 'set' | 'change', action: (payload: { password?: string; newPassword?: string }) => Promise<void>, title = '', description = '') {
  pwDialog.mode = mode; pwDialog.title = title; pwDialog.description = description; pwDialog.error = ''; pwDialog.busy = false;
  pendingPasswordAction = action; pwDialog.visible = true;
}
async function onPasswordConfirm(payload: { password?: string; newPassword?: string }) {
  if (!pendingPasswordAction || pwDialog.busy) return;
  pwDialog.busy = true; pwDialog.error = '';
  try { await pendingPasswordAction(payload); pwDialog.visible = false; pendingPasswordAction = null; }
  catch (e) { pwDialog.error = e instanceof Error ? e.message : '操作失败，请重试。'; }
  finally { pwDialog.busy = false; }
}
// 敏感操作：已设置密码 → 统一走密码复核对话框；未设置密码 → 直接执行（服务端同样不要求复核）。
function sensitive(title: string, description: string, run: (password?: string) => Promise<void>) {
  if (factors.value?.passwordSet) openPwDialog('reauth', ({ password }) => run(password), title, description);
  else void run(undefined).then(() => { /* 成功提示由调用方写入 mfaMsg */ }).catch((e: unknown) => { mfaError.value = e instanceof Error ? e.message : '操作失败，请重试。'; });
}

// ---- 个人信息：用户名 / 用户 ID（模态框） ----
const nameInput = ref(''), handleInput = ref(''), profileMsg = ref('');
const nameDialog = reactive({ visible: false, busy: false, error: '' });
const handleDialog = reactive({ visible: false, busy: false, error: '', hint: '' });
const HANDLE_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{5,19}$/;
const handleValid = computed(() => HANDLE_PATTERN.test(handleInput.value) && handleInput.value.toLowerCase() !== (session.value?.handle ?? ''));
function openNameDialog() { nameInput.value = session.value?.name ?? ''; nameDialog.error = ''; nameDialog.visible = true; }
async function saveName() {
  nameDialog.busy = true; nameDialog.error = ''; profileMsg.value = '';
  try { await platform.updateDisplayName(nameInput.value); session.value = { ...session.value!, name: nameInput.value }; profileMsg.value = '用户名已更新。'; nameDialog.visible = false; }
  catch (e) { nameDialog.error = e instanceof Error ? e.message : '修改失败，请重试。'; }
  finally { nameDialog.busy = false; }
}
function openHandleDialog() { handleInput.value = session.value?.handle ?? ''; handleDialog.error = ''; handleDialog.hint = ''; handleDialog.visible = true; }
async function checkHandle() {
  handleDialog.hint = '';
  const value = handleInput.value.trim();
  if (!value || value.toLowerCase() === (session.value?.handle ?? '')) return;
  try {
    const result = await platform.handleAvailability(value);
    handleDialog.hint = result.available ? '✓ 可用' : result.reason === 'taken' ? '该用户 ID 已被占用' : result.reason === 'reserved' ? '该用户 ID 为系统保留' : '格式不正确：6–20 位，字母开头，仅字母 / 数字 / _ / -';
  } catch { /* 查询失败不阻塞提交 */ }
}
async function saveHandle() {
  handleDialog.busy = true; handleDialog.error = ''; profileMsg.value = '';
  try {
    const result = await platform.updateHandle(handleInput.value);
    session.value = { ...session.value!, handle: result.handle };
    handleInput.value = result.handle;
    profileMsg.value = `用户 ID 已更新，下次可修改时间：${new Date(result.nextChangeAt).toLocaleDateString(uiLocale.value)}。`;
    handleDialog.visible = false;
  } catch (e) { handleDialog.error = e instanceof Error ? e.message : '修改失败，请重试。'; }
  finally { handleDialog.busy = false; }
}

// ---- 密码与两步验证 ----
const factors = ref<MfaFactors | null>(null), factorsLoading = ref(false);
const securityMsg = ref('');
const mfaBusy = ref(false), mfaError = ref(''), mfaMsg = ref('');
const passkeyDialog = reactive({ visible: false, busy: false, error: '' }); const passkeyName = ref('');
const totpDialog = reactive({ visible: false, busy: false, error: '' });
const totpEnroll = ref<{ id: string; secret: string; otpauthUrl: string } | null>(null), totpCode = ref(''), totpDeviceName = ref('');
const confirmedTotpCount = computed(() => factors.value?.totp.filter(t => t.confirmed).length ?? 0);
const recoveryDialog = reactive({ visible: false, title: '恢复码已生成' }); const recoveryCodes = ref<string[]>([]); const recoveryMissing = ref(0);
async function refreshFactors() { factorsLoading.value = true; try { factors.value = await platform.mfaFactors(); } catch (e) { mfaError.value = e instanceof Error ? e.message : '读取两步验证状态失败'; } finally { factorsLoading.value = false; } }
function openPasswordDialog() {
  securityMsg.value = '';
  openPwDialog(factors.value?.passwordSet ? 'change' : 'set', async ({ password, newPassword }) => {
    const result = await platform.setPassword(newPassword!, password);
    securityMsg.value = result.mfa.factors.length ? '密码已保存。' : '密码已保存。请先注册两步验证，否则密码登录不可用。';
    await refreshFactors();
  }, factors.value?.passwordSet ? '修改登录密码' : '设置登录密码', factors.value?.passwordSet ? '需先验证当前密码。' : '密码 14–256 位；密码登录强制两步验证。');
}
function openPasskeyDialog() { passkeyName.value = ''; passkeyDialog.error = ''; passkeyDialog.visible = true; }
async function runAddPasskey() {
  passkeyDialog.busy = true; passkeyDialog.error = '';
  try {
    const options = await platform.passkeyRegisterOptions();
    const credential = await createPasskey(options);
    await platform.passkeyRegister(options.challenge, passkeyName.value.trim() || null, credential);
    passkeyDialog.visible = false; mfaMsg.value = 'passkey 已注册。';
    await refreshFactors();
  } catch (e) { passkeyDialog.error = e instanceof Error ? e.message : '注册失败'; }
  finally { passkeyDialog.busy = false; }
}
function removePasskey(credentialId: string, name: string | null) {
  mfaMsg.value = '';
  sensitive('移除 passkey', `移除「${name || '未命名 passkey'}」后，该设备无法再用它验证登录。`, async password => {
    await platform.passkeyRemove(credentialId, password);
    mfaMsg.value = 'passkey 已移除。';
    await refreshFactors();
  });
}
async function startTotp() {
  mfaMsg.value = ''; totpDialog.visible = true; totpDialog.busy = true; totpDialog.error = ''; totpEnroll.value = null; totpCode.value = ''; totpDeviceName.value = '';
  try { const result = await platform.totpEnroll(); totpEnroll.value = { id: result.id, secret: result.secret, otpauthUrl: result.otpauthUrl }; await refreshFactors(); }
  catch (e) { totpDialog.error = e instanceof Error ? e.message : '发起注册失败'; }
  finally { totpDialog.busy = false; }
}
async function confirmTotp() {
  if (!totpEnroll.value) return;
  totpDialog.busy = true; totpDialog.error = '';
  try { await platform.totpConfirm(totpEnroll.value.id, totpCode.value, totpDeviceName.value || null); totpDialog.visible = false; totpEnroll.value = null; totpCode.value = ''; mfaMsg.value = '验证器应用已启用。'; await refreshFactors(); }
  catch (e) { totpDialog.error = e instanceof Error ? e.message : '确认失败，请检查动态码'; }
  finally { totpDialog.busy = false; }
}
function removeTotp(id: string, name: string | null) {
  mfaMsg.value = '';
  sensitive('停用验证器应用', `停用「${name || '未命名验证器'}」后无法再用它登录。`, async password => {
    await platform.totpRemove(id, password);
    mfaMsg.value = '验证器应用已停用。';
    await refreshFactors();
  });
}
function generateRecovery() {
  mfaMsg.value = ''; recoveryDialog.title = '恢复码已生成';
  sensitive('生成恢复码', '新码生成后，旧码全部作废。', async password => {
    const result = await platform.recoveryGenerate(password);
    recoveryCodes.value = result.codes; recoveryMissing.value = 0;
    recoveryDialog.visible = true;
    await refreshFactors();
  });
}
function revealRecovery() {
  mfaMsg.value = ''; recoveryDialog.title = '查看恢复码';
  sensitive('查看恢复码', '查看操作将记入审计。', async password => {
    const result = await platform.recoveryReveal(password);
    recoveryCodes.value = result.codes; recoveryMissing.value = result.missing;
    recoveryDialog.visible = true;
  });
}
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
function printCodes() {
  const win = window.open('', '_blank');
  if (!win) { mfaMsg.value = '浏览器阻止了弹窗，请允许后重试，或使用「复制全部」。'; return; }
  const account = session.value ? `${session.value.name}${session.value.handle ? ' (@' + session.value.handle + ')' : ''}` : '';
  win.document.write(ui("<!doctype html><html lang=\"zh-CN\"><head><meta charset=\"utf-8\"><title>Nexa Cloud 恢复码</title></head><body style=\"font-family:system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;max-width:640px;margin:40px auto;padding:0 24px;color:#1f2733\">\n<h1 style=\"font-size:22px;margin:0 0 6px\">Nexa Cloud · 两步验证恢复码</h1>\n<p style=\"font-size:13px;color:#66738a;margin:0 0 18px\">账户：{0}　·　打印时间：{1}</p>\n<p style=\"font-size:13px;line-height:1.8\">每个恢复码仅可使用一次，用后作废；重新生成会使整批旧码失效。请离线保存此页，不要截图上传或存入云端笔记。</p>\n<ol style=\"font-family:ui-monospace,Consolas,monospace;font-size:16px;line-height:2.3;letter-spacing:.1em;padding-left:28px\">{2}</ol>\n</body></html>", [escapeHtml(account), new Date().toLocaleString(uiLocale.value), recoveryCodes.value.map(code => `<li>${escapeHtml(code)}</li>`).join('')]));
  win.document.close();
  win.focus();
  win.print();
}
async function copyText(text: string) { try { await navigator.clipboard.writeText(text); mfaMsg.value = '已复制到剪贴板。'; } catch { mfaMsg.value = '复制失败，请手动选择复制。'; } }

// 会话全局同步：登出（含顶栏菜单发起的）或测试账户切换时立即响应；登出后前往独立登录页。
async function syncSession() {
  const next = await platform.session();
  session.value = next;
  if (!next) { factors.value = null; identities.value = undefined; summary.value = null; gotoLogin(); return; }
  if (next.setupRequired) { void router.replace('/register?setup=1'); return; }
  nameInput.value = next.name ?? ''; handleInput.value = next.handle ?? '';
  progression.value = undefined; entitlements.value = null; connections.value = [];
  void loadProgression();
  if (section.value === 'wallet') void loadEntitlements();
  if (section.value === 'linked') { void loadIdentities(); void loadMinecraft(); void loadConnections(); }
  if (section.value === 'security' && !testMode.value && !factors.value) void refreshFactors();
}

onMounted(async () => {
  window.addEventListener(SESSION_EVENT, syncSession);
  session.value = await platform.session();
  checking.value = false;
  if (!session.value) { gotoLogin(); return; }
  if (session.value.setupRequired) { void router.replace('/register?setup=1'); return; }
  void loadIdentities();
  void loadProgression();
  nameInput.value = session.value.name ?? '';
  handleInput.value = session.value.handle ?? '';
  if (section.value === 'tickets') void loadTickets();
  if (section.value === 'privacy') { void loadPolicies(); void loadPrivacy(); }
  if (section.value === 'delete') void loadDeletion();
  if (section.value === 'wallet') void loadEntitlements();
  if (section.value === 'linked') { void loadMinecraft(); void loadConnections(); }
  if (section.value === 'website' && session.value.staff) void loadSummary();
  if (section.value === 'security' && !testMode.value) void refreshFactors();
});
onUnmounted(() => { window.removeEventListener(SESSION_EVENT, syncSession); });
</script>
<style scoped>
.account-layout{grid-template-columns:220px minmax(0,1fr);gap:32px}
.account-navigation{position:sticky;top:20px;min-width:0}
.account-nav{position:static;display:flex;flex-direction:column;gap:8px;overflow:visible;padding:0;margin:0}
.account-nav-group{display:grid;gap:3px}
.account-nav-label{font-size:11px;font-weight:600;color:var(--market-muted);padding:14px 12px 6px;letter-spacing:.04em}
.account-nav a{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:10px;color:var(--market-text);font-size:13px;line-height:1.5;min-height:42px}
.account-nav a:hover{background:var(--market-surface-soft)}
.account-nav a.active{background:var(--market-accent-soft);color:var(--nc-accent);font-weight:600}
.account-nav-icon{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;flex-shrink:0;font-size:17px;color:var(--market-muted)}
.account-nav a.active .account-nav-icon{color:var(--nc-accent)}
.account-mobile-nav{display:none}
.account-shortcuts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:26px}
.account-shortcuts a{display:flex;align-items:center;gap:12px;padding:16px;border:1px solid var(--market-border);border-radius:12px;background:var(--market-surface)}
.account-shortcuts a:hover{border-color:var(--nc-accent)}
.account-shortcuts .account-nav-icon{width:32px;height:32px;color:var(--nc-accent)}
.account-shortcuts strong{display:block;font-size:13px;font-weight:600;line-height:1.6}
.account-shortcuts small{display:block;font-size:11px;color:var(--market-muted);line-height:1.6;margin-top:3px}
.account-back-link{display:inline-flex;margin-bottom:8px;color:var(--nc-accent);font-size:13px;text-decoration:underline;text-underline-offset:3px}
@media(max-width:800px){.account-layout{display:block}.account-navigation{position:static;margin-bottom:20px}.account-nav{display:none}.account-mobile-nav{display:grid;gap:8px;font-size:12px;font-weight:600;color:var(--market-muted)}.account-mobile-nav select{width:100%;min-height:44px;padding:10px 12px;border:1px solid var(--market-border);border-radius:10px;background:var(--market-surface);color:var(--market-text);font:inherit;font-size:14px}}
@media(max-width:480px){.account-shortcuts{grid-template-columns:1fr}}
.wallet-options{width:fit-content;max-width:100%;margin:20px 0}
.wallet-tokens{padding:4px 0 8px}.wallet-tokens .section-heading{margin-bottom:12px}.wallet-tokens p{color:var(--market-muted);margin-bottom:20px}.wallet-tokens button:disabled{cursor:not-allowed}
.summary-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:18px 0 6px}
.summary-cell{background:var(--market-surface-soft);border:1px solid var(--market-border);border-radius:12px;padding:16px 18px}
.summary-cell b{display:block;font-size:24px;font-weight:700;letter-spacing:-.02em;color:var(--nc-accent);line-height:1.15}
.summary-cell span{display:block;font-size:11.5px;color:var(--market-muted);margin-top:5px}
.summary-cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;margin-top:20px}
.summary-block h3{font-size:13px;font-weight:650;margin-bottom:10px}
.summary-line{display:grid;grid-template-columns:110px minmax(0,1fr) 56px;align-items:center;gap:12px;padding:7px 0;font-size:12px;color:var(--market-muted)}
.summary-line>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.summary-line>b{text-align:right;font-weight:600;color:var(--market-text);font-variant-numeric:tabular-nums}
.summary-line .track{height:7px;background:var(--market-surface-soft);border:1px solid var(--market-border);border-radius:999px;overflow:hidden}
.summary-line .track i{display:block;height:100%;background:var(--nc-accent);border-radius:999px;transition:width .4s ease}
.summary-note{font-size:11.5px;color:var(--market-muted);margin-top:16px;line-height:1.7}
@media(max-width:800px){.summary-grid{grid-template-columns:repeat(2,1fr)}.summary-cols{grid-template-columns:1fr;gap:14px}.summary-line{grid-template-columns:92px minmax(0,1fr) 48px}}
.test-mode-note{font-size:12px;color:var(--market-muted);background:var(--market-surface-soft);border:1px dashed var(--market-border);border-radius:10px;padding:12px 16px;margin:18px 0 0}
.seg-label{display:block;text-align:center;font-size:12px;color:#708693;margin:6px 0 10px}
.row-action{flex-shrink:0;margin-top:6px}
.nav-icon{font-size:15px}
.identity-icon :deep(svg){width:18px;height:18px}
.identity-icon .koi-icon{font-size:17px}
.factor-title{font-size:13px;font-weight:650;margin:22px 0 6px;padding-top:16px;border-top:1px solid #e8edf3}.factor-empty{font-size:12px;color:var(--market-muted);margin-bottom:10px;line-height:1.7}
.secret-box{display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--market-surface-soft);border:1px solid var(--market-border);border-radius:10px;padding:12px 14px;margin:0}
.secret-box code{font-size:14px;letter-spacing:.12em;font-weight:650;color:var(--nc-accent);overflow-wrap:anywhere}
.break-all{overflow-wrap:anywhere;font-size:11px;margin:0}
.recovery-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.recovery-grid code{background:#fff;border:1px solid var(--market-border);border-radius:8px;padding:8px 10px;font-size:13px;letter-spacing:.06em;text-align:center}
.dialog-field{display:grid;gap:8px;font-size:12px;color:#708693}.dialog-field input{padding:10px 12px;border:1px solid #dce7ed;border-radius:6px;color:#355260;background:#fff;width:100%}
@media(max-width:480px){.recovery-grid{grid-template-columns:1fr}.secret-box{flex-direction:column;align-items:flex-start}}
</style>
