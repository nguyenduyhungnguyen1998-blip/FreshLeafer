"""R5c signs a member back into the pantry. Original R2d remains isolated."""
from r2d import browser as ui


def invitations(b, f, root):
    secret = ui.fixture(f)
    for w, h in [(320, 568), (390, 844), (768, 1024), (1366, 936)]:
        with ui.open_browser(b,w,h) as first, ui.open_browser(b,w,h) as second:
            owner, user = ui.page(first), ui.page(second)
            ui.via(owner, root, 'link')
            ui.sign(owner, 'mai')
            original = ui.activate(owner, secret) if w == 320 else ui.summary(owner)
            owner.press('#family', 'Enter')
            owner.wait_for_selector('#invite')
            owner.keyboard.press('Escape')
            assert ui.summary(owner) == original
            owner.click('#family')
            role = 'editor' if w in (320, 768) else 'viewer'
            link = ui.make(owner, 6, role)
            before = ui.counts(f)
            with ui.open_browser(b,w,h) as wrong:
                other = ui.page(wrong)
                ui.recipient(other, root, link, 'an')
                message = ui.refusal(other, 'wrong')
                other.keyboard.press('Escape')
                other.wait_for_selector('#find')
                assert not other.locator('#accept').count()
                ui.clean_link(other)
            assert ui.counts(f) == before
            ui.recipient(user, root, link)
            user.wait_for_selector('#accept')
            ui.shot(user, 'preview')
            user.click('#accept')
            user.wait_for_selector('#continue')
            assert tuple(x-y for x,y in zip(ui.counts(f), before)) == (1,)*5
            user.click('#continue')
            user.wait_for_selector('#family')
            user.goto(root+ui.PATH)
            assert ui.summary(user) == original
            assert not user.locator('#seal,#read').count()
            ui.shot(user, 'joined')
            owner.reload()
            user.evaluate("""()=>{
              Object.defineProperty(document,'hidden',{value:true,configurable:true})
              document.dispatchEvent(new Event('visibilitychange'))
              window.denyOld=true
            }""")
            assert ui.PRIVATE not in user.inner_text('body')
            ui.remove(owner)
            user.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
            user.wait_for_selector('#safe')
            user.wait_for_timeout(160)
            assert user.evaluate('checked>0 && leaked===0') and ui.PRIVATE not in user.inner_text('body')
            ui.shot(user, 'revoked')
            link = ui.make(owner, 6, role)
            owner.get_by_role('button', name='Thu hồi · Hà').click()
            owner.click('#confirmFamily')
            owner.wait_for_selector('#invite')
            with ui.open_browser(b,w,h) as invalid:
                other = ui.page(invalid)
                ui.recipient(other, root, link)
                assert ui.refusal(other, 'cancelled') == message
            ui.private_clear(owner)
            ui.private_clear(user)
            print('Invite, accept, revoke membership, cancel invitation', w, role)
    ui.expired(b, f, root, message)
