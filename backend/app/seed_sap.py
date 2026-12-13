"""Trois cas SAP SD fictifs chargés avec l’organisation de démonstration."""

from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Account, Category, Channel, Organization, Priority, Role, SapSalesOrder, User
from app.modules.requests import service
from app.modules.sap_sales import attach


@dataclass(frozen=True)
class Scenario:
    number: int
    account: str
    category: str
    title: str
    description: str
    delivered: bool
    disputed: bool = False


SCENARIOS = (
    Scenario(
        1,
        "Atelier Morel SARL",
        "DELIVERY",
        "SAP SD · Commande non reçue",
        "Le client demande où en est sa commande. La date de livraison promise est dépassée et le dépôt "
        "doit confirmer la nouvelle date d’expédition.",
        False,
    ),
    Scenario(
        2,
        "Batiservices Ouest",
        "BILLING",
        "SAP SD · Facture contestée",
        "Le client a réceptionné la livraison mais conteste le prix facturé. Il demande de comparer "
        "la facture et sa commande avant de lui répondre.",
        True,
        True,
    ),
    Scenario(
        3,
        "Atelier Morel SARL",
        "ORDER",
        "SAP SD · Copie de facture",
        "Le client demande le numéro de la facture correspondant à sa commande, déjà livrée dans les délais.",
        True,
    ),
)


def seed_sap(db: Session, org: Organization) -> int:
    if not org.is_synthetic:
        return 0
    db.execute(select(Organization.id).where(Organization.id == org.id).with_for_update())
    known = set(db.scalars(select(SapSalesOrder.order_number).where(SapSalesOrder.organization_id == org.id)))
    actor = db.scalar(select(User).where(User.organization_id == org.id, User.role == Role.MANAGER))
    if actor is None:
        return 0
    accounts = {a.name: a for a in db.scalars(select(Account).where(Account.organization_id == org.id))}
    categories = {c.code: c for c in db.scalars(select(Category).where(Category.organization_id == org.id))}
    loaded_at = service.now().replace(microsecond=0)
    today = loaded_at.date()
    added = 0
    for case in SCENARIOS:
        number = f"{52000 + case.number:010d}"
        account = accounts.get(case.account)
        category = categories.get(case.category)
        if number in known or account is None or category is None:
            continue
        db.add(
            SapSalesOrder(
                organization_id=org.id,
                account_id=account.id,
                order_number=number,
                ordered_on=today - timedelta(days=10),
                promised_on=today - timedelta(days=4),
                delivery_number=f"{80001000 + case.number:010d}",
                shipped_on=today - timedelta(days=7) if case.delivered else None,
                delivered_on=today - timedelta(days=5) if case.delivered else None,
                invoice_number=f"{90001000 + case.number:010d}" if case.delivered else None,
                invoiced_on=today - timedelta(days=3) if case.delivered else None,
                billing_disputed=case.disputed,
            )
        )
        with service.frozen_clock(loaded_at):
            req = service.create_request(
                db, actor, account.id, Channel.EMAIL, case.title, case.description, is_synthetic=True
            )
            service.update_fields(
                db,
                req,
                actor,
                {
                    "category_id": category.id,
                    "priority": Priority.HIGH if not case.delivered else Priority.MEDIUM,
                    "team_id": category.default_team_id,
                },
            )
            attach(db, req, actor, number)
        added += 1
    return added
